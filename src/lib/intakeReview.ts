import { z } from "zod";
import { reviewDraft } from "@/contracts/intake";
import { maxWorkloads, type EditableWorkload, type ModelOption, type WorkloadDraft } from "@/contracts/workload";
import { workloadsSchema } from "@/contracts/workloadSchema";
import type { Edit } from "@/hooks/useWorkloadDraft";

import { classifyFailure, requestId, retryTime, type IntakeFailure } from "./intakeFailure";

const success = reviewDraft.extend({ requestId });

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
  return classifyFailure(payload).message;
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

export const deadlineMs = 15_000;

export async function requestIntake(description: string, options: ModelOption[], signal: AbortSignal):
  Promise<IntakeReview | IntakeFailure> {
  signal.throwIfAborted();
  const deadline = new AbortController();
  const combined = AbortSignal.any([signal, deadline.signal]);
  const timer = setTimeout(() => deadline.abort(), deadlineMs);

  async function send() {
    const response = await fetch("/api/intake", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }), signal: combined, redirect: "error", cache: "no-store",
    });
    let payload: unknown;
    try { payload = await response.json(); }
    catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    if (response.ok) {
      const draft = readIntake(payload, options);
      if (draft) return draft;
    }
    const problem = classifyFailure(response.ok ? null : payload);
    const retryAt = retryTime(response.headers.get("Retry-After"), Date.now());
    return { ...problem, retryAt };
  }

  try {
    // Also bound body reading and transports that ignore the abort signal.
    const stopped = new Promise<never>((_, reject) => {
      combined.addEventListener("abort", () => reject(combined.reason), { once: true });
    });
    const result = await Promise.race([send(), stopped]);
    signal.throwIfAborted();
    return result;
  } catch {
    signal.throwIfAborted();
    return { action: "retry", message: deadline.signal.aborted
      ? "The request timed out. You can retry or enter workloads manually."
      : "Connection lost. Check your network before retrying." };
  } finally {
    clearTimeout(timer);
  }
}

// Lock synchronously, before React commits the loading state.
export function beginIntake(active: { current: AbortController | null }) {
  if (active.current) return null;
  active.current = new AbortController();
  return active.current;
}
