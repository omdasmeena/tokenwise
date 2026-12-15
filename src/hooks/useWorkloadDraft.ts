import { useRef, useState } from "react";
import type { ModelOption, WorkloadDraft } from "@/contracts/workload";
import { tasks, type Quality } from "@/domain/catalog/types";

export const maxWorkloads = 20;
export const qualities = [
  "Must stay frontier", "Good enough is fine", "Cheapest that works",
] as const satisfies readonly Quality[];

// Only an unavailable catalog permits an empty provider during editing.
export type DraftRow = Omit<WorkloadDraft, "provider"> & {
  provider: WorkloadDraft["provider"] | "";
};

type Field = Exclude<keyof WorkloadDraft, "id">;
type Change = { [K in Field]: [field: K, value: WorkloadDraft[K]] }[Field];
export type Edit = (...change: Change) => void;

function defaultProvider(options: ModelOption[]) {
  return options.find(option => !option.alternative)?.provider ?? "";
}

function blank(id: string, options: ModelOption[]): DraftRow {
  return {
    id, name: "", provider: defaultProvider(options),
    model: "", allowAlternative: false, monthlyRequests: "", inputTokens: "",
    outputTokens: "", task: tasks[0], quality: qualities[1], repeatedPrefix: "0", batchEligible: "0",
  };
}

function update(row: DraftRow, options: ModelOption[], [field, value]: Change): DraftRow {
  if (field === "allowAlternative") {
    if (typeof value !== "boolean") return row;
    const reset = !value && options.some(o => o.provider === row.provider && o.alternative);
    if (reset) return { ...row, allowAlternative: false, provider: defaultProvider(options), model: "" };
    return { ...row, allowAlternative: value };
  }

  if (typeof value !== "string") return row;
  const available = options.filter(o => !o.alternative || row.allowAlternative);
  switch (field) {
    case "provider":
      return value !== row.provider && available.some(o => o.provider === value)
        ? { ...row, provider: value, model: "" } : row;
    case "model":
      return value === "" || available.some(o => o.provider === row.provider && o.id === value)
        ? { ...row, model: value } : row;
    case "quality":
      return qualities.includes(value) ? { ...row, quality: value } : row;
    case "task":
      return tasks.includes(value) ? { ...row, task: value } : row;
    case "name":
    case "monthlyRequests":
    case "inputTokens":
    case "outputTokens":
    case "repeatedPrefix":
    case "batchEligible":
      // Keep raw drafts while editing. Native constraints expose invalid numbers.
      return { ...row, [field]: value };
    default:
      return row;
  }
}

export function useWorkloadDraft(options: ModelOption[]) {
  const next = useRef(2);
  const [rows, setRows] = useState(() => [blank("workload-1", options)]);

  function add() {
    if (rows.length >= maxWorkloads) return;
    // Skip existing IDs after restoration. Never mutate the ref inside a state updater.
    let id: string;
    do {
      id = "workload-" + next.current++;
    } while (rows.some(row => row.id === id));
    const draft = blank(id, options);
    setRows(current => current.length >= maxWorkloads || current.some(row => row.id === id)
      ? current : [...current, draft]);
  }

  function remove(id: string) {
    setRows(current => current.length > 1 ? current.filter(row => row.id !== id) : current);
  }

  function edit(id: string): Edit {
    return (...change) => setRows(current => current.map(row =>
      row.id === id ? update(row, options, change) : row));
  }

  return { rows, add, remove, edit };
}
