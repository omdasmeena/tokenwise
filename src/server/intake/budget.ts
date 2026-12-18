import "server-only";
import { z } from "zod";
import { database } from "../db";
import { IntakeError } from "./errors";
import { type generation, promptVersion } from "./prompt";

type Body = ReturnType<typeof generation>;
type Ledger = typeof database.budget;
type Action = Parameters<Ledger>[0]["p_action"];
const positive = z.int().positive().max(1_000_000_000);
const tariff = z.strictObject({
  model: z.string().regex(/^gemini-[a-z0-9.-]+$/), revision: z.string().min(1),
  mode: z.literal("standard-text"), prompt: z.literal(promptVersion), validUntil: z.iso.datetime(),
  inputPerMillion: positive, outputPerMillion: positive,
  input: positive.max(4096), output: positive.max(2048), thinking: z.int().min(0).max(1_000_000),
});
type Tariff = z.infer<typeof tariff>;
export type Evidence = { tariff: Tariff; covers: (body: Body) => boolean };

// No approved billing profile. Activation requires a reviewed exact model revision,
// text-only tariff, and proof covering the complete request and hidden generation.
const approved: readonly Evidence[] = [];

export function costMicroUsd(rates: Tariff, input: number, output: number) {
  const numerator = BigInt(input) * BigInt(rates.inputPerMillion) +
    BigInt(output) * BigInt(rates.outputPerMillion);
  const charge = Number((numerator + BigInt(999999)) / BigInt(1000000));
  if (!Number.isSafeInteger(charge) || charge < 0) throw new IntakeError("safeguards_unavailable");
  return charge;
}

const count = z.int().nonnegative().max(2147483647);
const usage = z.strictObject({
  promptTokenCount: count.positive(), candidatesTokenCount: count.positive(),
  thoughtsTokenCount: count.default(0), totalTokenCount: count.positive(),
  cachedContentTokenCount: z.literal(0).optional(), toolUsePromptTokenCount: z.literal(0).optional(),
});

function reconcile(t: Tariff, raw: unknown, revision: unknown) {
  const parsed = usage.safeParse(raw);
  const c = z.record(z.string(), z.number().catch(0)).safeParse(raw).data;
  const violation = (revision !== undefined && revision !== t.revision) ||
    (c?.promptTokenCount ?? 0) > t.input || (c?.candidatesTokenCount ?? 0) > t.output ||
    (c?.thoughtsTokenCount ?? 0) > t.thinking || (c?.toolUsePromptTokenCount ?? 0) > 0 ||
    (c?.totalTokenCount ?? 0) > t.input + t.output + t.thinking;
  if (violation && c && revision === t.revision) {
    // Preserve the known text charge on an overrun even if auxiliary fields
    // prevent us from treating the envelope as reliable for a refund.
    const known = z.object({
      promptTokenCount: count, candidatesTokenCount: count, thoughtsTokenCount: count.default(0),
    }).safeParse(raw);
    if (known.success) {
      const u = known.data;
      return { violation, amount: costMicroUsd(t, u.promptTokenCount, u.candidatesTokenCount + u.thoughtsTokenCount) };
    }
  }
  if (!parsed.success || revision !== t.revision ||
      (t.thinking > 0 && c?.thoughtsTokenCount === undefined)) return { violation, amount: null };
  const { promptTokenCount: input, candidatesTokenCount, thoughtsTokenCount, totalTokenCount } = parsed.data;
  const output = candidatesTokenCount + thoughtsTokenCount;
  return { violation, amount: input + output === totalTokenCount ? costMicroUsd(t, input, output) : null };
}

export type Reservation = {
  dispatch: (signal: AbortSignal) => Promise<void>;
  observe: (usage: unknown, revision: unknown) => void;
  settle: (successful: boolean) => Promise<void>;
};

export async function reserveBudget(input: { requestId: string; model: string; body: Body },
  ledger: Ledger = database.budget, evidence = approved.find(p => p.tariff.model === input.model)): Promise<Reservation> {
  const unavailable = new IntakeError("safeguards_unavailable");
  const checked = tariff.safeParse(evidence?.tariff);
  if (!checked.success || !evidence || input.model !== checked.data.model ||
      input.body.generationConfig.maxOutputTokens > checked.data.output ||
      input.body.generationConfig.candidateCount !== 1 || evidence.covers(input.body) !== true) throw unavailable;
  const t = checked.data;
  const expires = Date.parse(t.validUntil);
  if (!Number.isFinite(expires) || expires <= Date.now()) throw unavailable;
  const maximum = costMicroUsd(t, t.input, t.output + t.thinking);
  if (!maximum || maximum > 5000000) throw unavailable;

  async function transition(action: Action, amount: number | null = null) {
    try {
      const value = await ledger({ p_id: input.requestId, p_action: action, p_amount: amount });
      return z.strictObject({ code: z.string(), retry: z.int().min(1).max(86400).optional() }).parse(value);
    } catch { throw unavailable; }
  }
  const reservation = await transition("reserve", maximum);
  if (reservation.code === "exhausted" && reservation.retry)
    throw new IntakeError("budget_exhausted", reservation.retry);
  if (reservation.code !== "reserved") throw unavailable;
  let observation: ReturnType<typeof reconcile> = { amount: null, violation: false };
  return {
    async dispatch(signal) {
      if (signal.aborted || Date.now() >= expires) {
        await transition("release");
        throw unavailable;
      }
      if ((await transition("dispatch")).code !== "dispatched") throw unavailable;
      // A slow RPC can straddle the evidence deadline. Keep the reservation
      // charged once dispatch has been recorded, even if we stop here.
      if (Date.now() >= expires) {
        await transition("settle");
        throw unavailable;
      }
    },
    observe(raw, revision) { observation = reconcile(t, raw, revision); },
    async settle(successful) {
      const { amount, violation } = observation;
      const result = await transition(violation ? "violation" : "settle", successful || violation ? amount : null);
      if (violation || !["settled", "replayed"].includes(result.code)) throw unavailable;
    },
  };
}
