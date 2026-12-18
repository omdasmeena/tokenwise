import "server-only";
import { intakeConfig, trustedOrigin } from "../env";
import { description } from "./body";
import { failure, IntakeError, reply } from "./errors";
import { gemini, type Provider } from "./gemini";
import { normalize } from "./normalize";
import { generation, promptVersion } from "./prompt";
import type { Reservation } from "./budget";

export type Safeguards = {
  rateLimit(request: Request): Promise<boolean>;
  reserve(input: { requestId: string; model: string; body: ReturnType<typeof generation>;
    promptVersion: string; maxInputTokens: number }): Promise<boolean | Reservation>;
};

async function dispatch(provider: Provider, config: ReturnType<typeof intakeConfig>,
  body: ReturnType<typeof generation>, client: AbortSignal, reservation?: Reservation) {
  const controller = new AbortController();
  const expired = new IntakeError("provider_timeout");
  const signal = AbortSignal.any([client, controller.signal]);
  const timer = setTimeout(() => controller.abort(expired), 8000);
  let cancel: () => void = () => {};
  try {
    signal.throwIfAborted();
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => reject(expired);
      signal.addEventListener("abort", cancel, { once: true });
    });
    return await Promise.race([provider(config, body, signal, reservation?.observe), stopped]);
  } catch (error) {
    if (signal.aborted) throw expired;
    throw error instanceof IntakeError ? error : new IntakeError("provider_failure");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

export async function handleIntake(request: Request, guards?: Safeguards, provider: Provider = gemini) {
  const requestId = crypto.randomUUID();
  try {
    let expected;
    if (process.env.NODE_ENV === "production" && process.env.AI_INTAKE_ENABLED === "true") {
      try { expected = trustedOrigin(process.env.APP_BASE_URL ?? ""); }
      catch { throw new IntakeError("safeguards_unavailable"); }
    }
    const text = await description(request, expected);
    if (process.env.AI_INTAKE_ENABLED !== "true") throw new IntakeError("intake_disabled");
    if (!guards?.rateLimit || !guards.reserve) throw new IntakeError("safeguards_unavailable");
    let reservation: Reservation | undefined;
    let config;
    let body;
    try {
      if (await guards.rateLimit(request) !== true) throw new IntakeError("rate_limited");
      config = intakeConfig();
      body = generation(text);
      const grant = await guards.reserve({ requestId, model: config.model, body, promptVersion, maxInputTokens: 4096 });
      if (!grant) throw new IntakeError("budget_exhausted");
      // Legacy boolean guards are only for the offline provider fixtures.
      if (grant === true && process.env.NODE_ENV !== "test") throw new IntakeError("safeguards_unavailable");
      if (grant !== true) {
        reservation = grant;
        await reservation.dispatch(request.signal);
      }
    } catch (error) {
      throw error instanceof IntakeError ? error : new IntakeError("safeguards_unavailable");
    }
    let successful = false;
    try {
      const output = await dispatch(provider, config, body, request.signal, reservation);
      successful = true;
      return reply(requestId, normalize(output, text));
    } finally {
      await reservation?.settle(successful);
    }
  } catch (error) {
    return failure(requestId, error);
  }
}
