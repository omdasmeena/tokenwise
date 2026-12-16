import type { ModelId } from "@/domain/catalog/models";
import type { Provider, Quality, Task } from "@/domain/catalog/types";

export const maxWorkloads = 20;
export const qualities = [
  "Must stay frontier", "Good enough is fine", "Cheapest that works",
] as const satisfies readonly Quality[];

// Keep incomplete edits (including cleared numeric inputs) until validation.
export type WorkloadDraft = {
  id: string;
  name: string;
  provider: Provider | "";
  model: ModelId | "";
  allowAlternative: boolean;
  monthlyRequests: string;
  inputTokens: string;
  outputTokens: string;
  task: Task;
  quality: Quality;
  repeatedPrefix: string;
  batchEligible: string;
};

// AI review may lack enum selections that manual drafts always initialize.
export type EditableWorkload = Omit<WorkloadDraft, "task" | "quality"> & {
  task: Task | "";
  quality: Quality | "";
};

export type ModelOption = {
  id: ModelId;
  provider: Provider;
  name: string;
  alternative: boolean;
  warnings: string[];
};

// Positive decimal suffixes keep generated heading and field anchors unambiguous.
export function isWorkloadId(value: unknown): value is string {
  return typeof value === "string" && /^workload-[1-9]\d{0,14}$/.test(value);
}

export function isPercentage(value: unknown): boolean {
  return (typeof value === "string" || typeof value === "number") &&
    /^(?:\d+(?:\.\d)?|\.\d)$/.test(String(value)) && Number(value) <= 100;
}
