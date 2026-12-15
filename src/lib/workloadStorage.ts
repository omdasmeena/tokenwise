import { z } from "zod";
import { isWorkloadId, maxWorkloads, qualities, type ModelOption, type WorkloadDraft } from "@/contracts/workload";
import { tasks } from "@/domain/catalog/types";

export const workloadKey = "tokenwise.workloads";
const version = 1;
// UTF-16 code units. Leave ample room for 20 incomplete UI rows.
const maxPayload = 128 * 1024;
const text = z.string().max(256);
export class DraftSizeError extends Error {}

// This boundary admits unfinished text. Only the quote schema parses numbers.
const storedRow = z.strictObject({
  id: z.unknown().optional(), name: text, provider: text, model: text,
  allowAlternative: z.boolean(), task: z.enum(tasks), quality: z.enum(qualities),
  monthlyRequests: text, inputTokens: text, outputTokens: text,
  repeatedPrefix: text, batchEligible: text,
});
const envelope = z.strictObject({ version: z.literal(version), rows: z.array(z.unknown()) });

type Recovery = { rows: WorkloadDraft[]; warning: string };

export function restoreDraft(raw: string | null, options: ModelOption[]): Recovery {
  if (raw === null) return { rows: [], warning: "" };
  if (raw.length > maxPayload)
    return { rows: [], warning: "The saved draft exceeds the safe size limit." };
  const unreadable = { rows: [], warning: "The saved draft is damaged or uses an unsupported version." };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return unreadable; }
  const parsed = envelope.safeParse(data);
  if (!parsed.success || !parsed.data.rows.length) return unreadable;

  const reserved = new Set<string>();
  for (const entry of parsed.data.rows) {
    if (entry && typeof entry === "object" && "id" in entry && isWorkloadId(entry.id))
      reserved.add(entry.id);
  }
  const rows: WorkloadDraft[] = [];
  const ids = new Set<string>();
  const warnings = new Set<string>();
  for (const entry of parsed.data.rows) {
    if (rows.length >= maxWorkloads) {
      warnings.add("Only the first " + maxWorkloads + " usable workloads were restored.");
      break;
    }
    const result = storedRow.safeParse(entry);
    if (!result.success) {
      warnings.add("Some saved workloads could not be read.");
      continue;
    }
    const draft = result.data;
    let id: string;
    if (isWorkloadId(draft.id) && !ids.has(draft.id)) {
      id = draft.id;
    } else {
      let next = 1;
      while (reserved.has("workload-" + next) || ids.has("workload-" + next)) next++;
      id = "workload-" + next;
      warnings.add("Invalid or duplicate workload IDs were repaired.");
    }
    ids.add(id);
    const choices = options.filter(o => o.provider === draft.provider &&
      (!o.alternative || draft.allowAlternative));
    const provider = choices[0]?.provider ?? "";
    const model = choices.find(o => o.id === draft.model)?.id ?? "";
    if (provider !== draft.provider || model !== draft.model)
      warnings.add("Choose a new provider or model for unavailable selections.");
    rows.push({ ...draft, id, provider, model });
  }
  return { rows, warning: [...warnings].join(" ") };
}

export function saveDraft(rows: WorkloadDraft[], previous: string | null, replace = false) {
  // Compare before writing to detect stale tabs. localStorage has no atomic
  // compare-and-swap, so concurrent writers can still race.
  const storage = window.localStorage;
  const current = storage.getItem(workloadKey);
  if (!replace && current !== previous) return null;
  if (rows.some(row => !storedRow.safeParse(row).success || !isWorkloadId(row.id)))
    throw new DraftSizeError();
  const raw = JSON.stringify({ version, rows });
  if (raw.length > maxPayload) throw new DraftSizeError();
  if (current !== raw) storage.setItem(workloadKey, raw);
  return raw;
}
