import { useEffect, useRef, useState } from "react";
import { maxWorkloads, qualities, type ModelOption, type WorkloadDraft as DraftRow } from "@/contracts/workload";
import { prepareImport, type IntakeReview } from "@/lib/intakeReview";
import { tasks } from "@/domain/catalog/types";
import { DraftSizeError, restoreDraft, saveDraft, workloadKey } from "@/lib/workloadStorage";

type Field = Exclude<keyof DraftRow, "id">;
type Change = { [K in Field]: [field: K, value: DraftRow[K]] }[Field];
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
      // Keep raw drafts while editing. Validation runs separately.
      return { ...row, [field]: value };
    default:
      return row;
  }
}

type StorageStatus = "loading" | "ready" | "restored" | "saved" | "paused" | "failed";

export function useWorkloadDraft(options: ModelOption[]) {
  const next = useRef(2);
  const [rows, setRows] = useState(() => [blank("workload-1", options)]);
  const [status, setStatus] = useState<StorageStatus>("loading");
  const [warning, setWarning] = useState("");
  const previous = useRef<string | null>(null);
  // Keep rapid edits in order without putting storage writes inside React updaters.
  const latest = useRef(rows);
  const paused = useRef(true);
  const initialOptions = useRef(options);
  const initialized = useRef(false);

  function conflict() {
    paused.current = true;
    setStatus("paused");
    setWarning("The saved draft changed in another tab. Your entries here have been kept.");
  }

  useEffect(() => {
    let active = true;
    function changed(event: StorageEvent) {
      if (!initialized.current || (event.key !== workloadKey && event.key !== null)) return;
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
        if (window.localStorage.getItem(workloadKey) !== previous.current) conflict();
      } catch {
        paused.current = true;
        setStatus("failed");
        setWarning("Browser storage is unavailable. Your edits remain in this tab.");
      }
    }
    window.addEventListener("storage", changed);
    queueMicrotask(() => {
      if (!active || initialized.current) return;
      initialized.current = true;
      try {
        const raw = window.localStorage.getItem(workloadKey);
        const restored = restoreDraft(raw, initialOptions.current);
        previous.current = raw;
        if (restored.rows.length) {
          latest.current = restored.rows;
          setRows(restored.rows);
        }
        paused.current = !!restored.warning;
        setWarning(restored.warning);
        setStatus(restored.warning ? "paused" : raw === null ? "ready" : "restored");
      } catch {
        setStatus("failed");
        setWarning("Browser storage is unavailable. Edits will stay in this tab only.");
      }
    });
    return () => {
      active = false;
      window.removeEventListener("storage", changed);
    };
  }, []);

  function commit(updated: DraftRow[], action: "edit" | "retry" | "replace" = "edit") {
    if (!initialized.current) return;
    latest.current = updated;
    setRows(updated);
    if (paused.current && action === "edit") return;
    try {
      const raw = saveDraft(updated, previous.current, action === "replace");
      if (raw === null) return conflict();
      previous.current = raw;
      paused.current = false;
      setWarning("");
      setStatus("saved");
    } catch (error) {
      paused.current = true;
      setStatus("failed");
      if (error instanceof DraftSizeError) {
        setWarning("A field exceeds 256 characters or the draft is too large. Shorten it and retry saving.");
        return;
      }
      setWarning("Unable to save. Check browser permissions or free up storage. Edits remain in this tab.");
    }
  }

  function add() {
    const current = latest.current;
    if (current.length >= maxWorkloads) return;
    let id: string;
    do {
      id = "workload-" + next.current++;
    } while (current.some(row => row.id === id));
    commit([...current, blank(id, options)]);
  }

  function importReviewed(review: IntakeReview, replace: boolean) {
    if (!initialized.current) return null;
    const batch = prepareImport(latest.current, review, replace, next.current);
    if (!batch) return null;
    next.current = batch.next;
    commit(batch.rows);
    return batch.first;
  }

  function remove(id: string) {
    if (latest.current.length > 1) commit(latest.current.filter(row => row.id !== id));
  }

  function edit(id: string): Edit {
    return (...change) => commit(latest.current.map(row =>
      row.id === id ? update(row, options, change) : row));
  }

  function reset() {
    if (!initialized.current) return false;
    try {
      window.localStorage.removeItem(workloadKey);
      previous.current = null;
      paused.current = false;
      setWarning("");
      setStatus("ready");
    } catch {
      paused.current = true;
      setStatus("failed");
      setWarning("Browser storage could not be cleared. Your current entries were kept.");
      return false;
    }
    latest.current = [blank("workload-" + next.current++, options)];
    setRows(latest.current);
    return true;
  }

  return {
    rows, add, remove, edit, importReviewed, status, warning, reset,
    retry: () => commit(latest.current, "retry"),
    replace: () => commit(latest.current, "replace"),
  };
}
