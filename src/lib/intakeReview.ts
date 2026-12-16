import { z } from "zod";
import { reviewDraft } from "@/contracts/intake";
import { maxWorkloads, type EditableWorkload, type ModelOption, type WorkloadDraft } from "@/contracts/workload";
import { workloadsSchema } from "@/contracts/workloadSchema";
import type { Edit } from "@/hooks/useWorkloadDraft";

const requestId = z.string().min(1).max(128);
const success = reviewDraft.extend({ requestId });
const failure = z.strictObject({
  requestId,
  error: z.strictObject({
    code: z.string().regex(/^[a-z_]{1,64}$/), message: z.string().max(512),
    fields: z.array(z.string().max(64)).max(10),
  }),
});

type Original = z.infer<typeof reviewDraft>["workloads"][number];
export type IntakeReview = {
  items: { original: Original; initial: EditableWorkload; row: EditableWorkload }[];
  confirmed: boolean;
};

export function readIntake(payload: unknown, options: ModelOption[]): IntakeReview | null {
  const result = success.safeParse(payload);
  if (!result.success) return null;
  const items = result.data.workloads.map((original, index) => {
    const v = original.values;
    const provider = options.find(o => o.provider === v.provider && !o.alternative)?.provider ?? "";
    const model = options.find(o => o.provider === provider && o.id === v.model && !o.alternative)?.id ?? "";
    const row: EditableWorkload = {
      id: "workload-" + (index + 1), name: v.name ?? "", provider, model, allowAlternative: false,
      monthlyRequests: String(v.monthlyRequests ?? ""), inputTokens: String(v.inputTokens ?? ""),
      outputTokens: String(v.outputTokens ?? ""), repeatedPrefix: String(v.repeatedPrefix ?? ""),
      batchEligible: String(v.batchEligible ?? ""), task: v.task ?? "", quality: v.quality ?? "",
    };
    return { original, initial: row, row };
  });
  return { items, confirmed: false };
}

export function intakeError(payload: unknown) {
  const result = failure.safeParse(payload);
  if (!result.success) return "The response could not be verified. Try manual input.";
  return result.data.error.code === "invalid_request"
    ? "Check your workload description and try again."
    : "AI intake is unavailable. You can still enter workloads manually.";
}

export function editReview(review: IntakeReview, index: number, [key, value]: Parameters<Edit>): IntakeReview {
  const items = review.items.map((item, i) => {
    if (i !== index) return item;
    const row = { ...item.row, [key]: value };
    if (key === "provider" && value !== item.row.provider) row.model = "";
    if (key === "allowAlternative" && !value && row.provider === "Together AI") {
      row.provider = "";
      row.model = "";
    }
    return { ...item, row };
  });
  return { items, confirmed: false };
}

// Allocate against the latest manual snapshot even for replacement. A new ID
// prevents prior assumptions and React field state from following an import.
export function prepareImport(current: WorkloadDraft[], review: IntakeReview, replace: boolean, next: number) {
  const kept = replace ? [] : current;
  if (!review.confirmed || kept.length + review.items.length > maxWorkloads) return null;
  const ids = new Set(current.map(row => row.id));
  const incoming: WorkloadDraft[] = [];
  for (const { row } of review.items) {
    if (!row.task || !row.quality) return null;
    let id: string;
    do { id = "workload-" + next++; } while (ids.has(id));
    incoming.push({ ...row, task: row.task, quality: row.quality, id });
  }
  if (!workloadsSchema.safeParse(incoming).success) return null;
  return { rows: [...kept, ...incoming], first: incoming[0].id, next };
}

export async function requestIntake(description: string, options: ModelOption[], signal: AbortSignal) {
  const response = await fetch("/api/intake", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }), signal, redirect: "error", cache: "no-store",
  });
  const payload: unknown = await response.json();
  signal.throwIfAborted();
  if (!response.ok) return intakeError(payload);
  return readIntake(payload, options) ?? "The extraction could not be verified. Try manual input.";
}
