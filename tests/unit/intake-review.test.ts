import { afterEach, expect, test, vi } from "vitest";
import { maxWorkloads, type ModelOption } from "@/contracts/workload";
import { workloadsSchema } from "@/contracts/workloadSchema";
import { editReview, intakeError, prepareImport, readIntake, requestIntake } from "@/lib/intakeReview";

const options: ModelOption[] = [{
  id: "gpt-6.3-astra", provider: "OpenAI", name: "Astra", alternative: false, warnings: [],
}, {
  id: "Qwen/Qwen3.5-9B", provider: "Together AI", name: "Qwen", alternative: true, warnings: [],
}];
const values = { name: "Chatbot", provider: "OpenAI", model: "gpt-6.3-astra",
  monthlyRequests: 1000, inputTokens: 500, outputTokens: 100, task: "Chat",
  quality: "Must stay frontier", repeatedPrefix: 0, batchEligible: 0 };
const provenance = Object.fromEntries(Object.keys(values).map(k => [k, k === "task" ? "inferred" : "explicit"]));
const row = { values, provenance, warnings: [] };
const payload = { requestId: "test", reviewRequired: true, workloads: [row] };
function review(count = 1) {
  const parsed = readIntake({ ...payload, workloads: Array(count).fill(row) }, options);
  if (!parsed) throw new Error("Invalid fixture");
  return parsed;
}
const confirmed = { ...review(), confirmed: true };
const manual = prepareImport([], confirmed, false, 2)?.rows ?? [];
afterEach(() => { vi.unstubAllGlobals(); });

test("invalid envelopes, unexpected values and inconsistent sources never become editable rows", () => {
  for (const malformed of [{ reviewRequired: false }, { workloads: [] }, { report: {} },
    { workloads: [{ ...row, values: { ...values, id: "workload-2" } }] },
    { workloads: [{ ...row, provenance: { ...provenance, task: "missing" } }] }])
    expect(readIntake({ ...payload, ...malformed }, options)).toBeNull();
  expect(intakeError({ error: { message: "secret" } })).not.toContain("secret");
});

test("missing enum and numeric fields stay blank while zero remains explicit", () => {
  const draft = readIntake({ ...payload, workloads: [{ ...row,
    values: { ...values, task: null, quality: null, monthlyRequests: null },
    provenance: { ...provenance, task: "missing", quality: "missing", monthlyRequests: "missing" },
  }] }, options);
  expect(draft?.items[0].row).toMatchObject({ task: "", quality: "", monthlyRequests: "", batchEligible: "0" });
  expect(draft?.items[0].original.provenance.batchEligible).toBe("explicit");
});

test("editing never changes original inference or retains confirmation", () => {
  const edited = editReview(confirmed, 0, ["task", "Summarization"]);
  expect(edited.items[0].original.provenance.task).toBe("inferred");
  expect(edited.items[0].initial.task).toBe("Chat");
  expect(edited.items[0].row.task).toBe("Summarization");
  expect(prepareImport(manual, edited, false, 3)).toBeNull();
});

test("incompatible and alternative selections require manual resolution", () => {
  const changed = editReview(confirmed, 0, ["provider", "Google"]);
  expect(changed.items[0].row.model).toBe("");
  for (const model of ["unknown", "Qwen/Qwen3.5-9B", "qwen/qwen3.8-27b"]) {
    const draft = readIntake({ ...payload, workloads: [{ ...row, values: { ...values, model,
      provider: model.startsWith("Q") ? "Together AI" : "OpenAI" } }] }, options);
    expect(draft?.items[0].row).toMatchObject({ model: "", allowAlternative: false });
  }
});

test("append preserves incomplete manual entries and assigns new identities even on replacement", () => {
  const current = [{ ...manual[0], name: "Manual", inputTokens: "" }];
  const batch = { ...review(2), confirmed: true };
  const appended = prepareImport(current, batch, false, 2);
  expect(appended?.rows[0]).toBe(current[0]);
  expect(appended?.rows.map(r => r.id)).toEqual(["workload-2", "workload-3", "workload-4"]);
  const replaced = prepareImport(current, batch, true, 2);
  expect(replaced?.rows).toEqual(appended?.rows.slice(1));
  expect(workloadsSchema.safeParse(replaced?.rows).success).toBe(true);
});

test("one invalid row or overflow rejects the entire batch without mutating manual state", () => {
  const snapshot = structuredClone(manual);
  const invalid = editReview(review(2), 1, ["outputTokens", "999999"]);
  expect(prepareImport(manual, { ...invalid, confirmed: true }, false, 3)).toBeNull();
  const full = { ...review(maxWorkloads), confirmed: true };
  expect(prepareImport(manual, full, false, 3)).toBeNull();
  expect(prepareImport(manual, full, true, 3)?.rows).toHaveLength(maxWorkloads);
  expect(manual).toEqual(snapshot);
});

test("a superseded response is discarded even when the transport ignores cancellation", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(payload)));
  const controller = new AbortController();
  const stale = requestIntake("older", options, controller.signal);
  controller.abort();
  await expect(stale).rejects.toMatchObject({ name: "AbortError" });
});

test("extraction posts only the description and stops at unconfirmed review", async () => {
  const fetch = vi.fn(async () => Response.json(payload));
  vi.stubGlobal("fetch", fetch);
  const draft = await requestIntake("example", options, new AbortController().signal);
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/intake", expect.objectContaining({
    method: "POST", body: JSON.stringify({ description: "example" }),
  }));
  expect(draft).toEqual(review());
  expect(prepareImport(manual, review(), false, 3)).toBeNull();
});
