import { expect, test } from "vitest";
import { extraction, fieldKeys, reviewDraft } from "@/contracts/intake";
import { maxWorkloads, qualities } from "@/contracts/workload";
import { tasks } from "@/domain/catalog/types";
import { models } from "@/domain/catalog/models";
import { normalize } from "@/server/intake/normalize";
import { generation } from "@/server/intake/prompt";

const empty = { name: null, provider: null, model: null, task: null, quality: null,
  monthlyRequests: null, inputTokens: null, outputTokens: null, repeatedPrefix: null,
  batchEligible: null, inferred: [] };
function parse(text: string, ...rows: Record<string, unknown>[]) {
  return normalize(JSON.stringify({ workloads: rows.map(row => ({ ...empty, ...row })) }), text);
}

test("wire schema requires all nullable keys and enforces the same enums and limits", () => {
  const root = JSON.parse(JSON.stringify(generation("Chat").generationConfig.responseJsonSchema));
  expect(root).toMatchObject({ additionalProperties: false, required: ["workloads"] });
  const collection = root.properties.workloads;
  expect(collection).toMatchObject({ minItems: 1, maxItems: maxWorkloads });
  const row = collection.items;
  expect(row.additionalProperties).toBe(false);
  expect(row.required.sort()).toEqual([...fieldKeys, "inferred"].sort());
  for (const key of fieldKeys) {
    expect(row.properties[key].anyOf).toContainEqual({ type: "null" });
    const partial: Record<string, unknown> = { ...empty };
    delete partial[key];
    expect(extraction.safeParse({ workloads: [partial] }).success).toBe(false);
  }
  expect(row.properties.task.anyOf[0].enum).toEqual(tasks);
  expect(row.properties.quality.anyOf[0].enum).toEqual(qualities);
  expect(row.properties.inferred.items.enum).toEqual(fieldKeys);
});

test.each([
  ["monthlyRequests", [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "100", true]],
  ["inputTokens", [-1, 0.5, {}, [], "0", false, -Infinity]],
  ["outputTokens", [NaN, 1e100, -2, 0.1]],
  ["repeatedPrefix", [100.1, -0.1, 4.01, "50", NaN]],
  ["batchEligible", [101, -1, 0.11, true, Infinity]],
  ["inferred", [null, ["task"], ["id"], ["name", "name"], {}]],
  ["name", ["x".repeat(101), {}]], ["provider", ["x".repeat(65), 1]],
  ["model", ["x".repeat(129), []]],
] as const)("strict extraction rejects invalid %s without coercion", (key, values) => {
  for (const value of values)
    expect(extraction.safeParse({ workloads: [{ ...empty, name: "App", [key]: value }] }).success).toBe(false);
});

test("rejects hidden metadata and invalid collection shapes", () => {
  for (const value of [null, [], {}, { workloads: [] }, { workloads: [null] }, { workloads: [empty], price: 0 },
    ...["warnings", "provenance", "qualityScore", "id", "allowAlternative", "savings", "constructor"]
      .map(key => ({ workloads: [{ ...empty, [key]: {} }] }))])
    expect(extraction.safeParse(value).success).toBe(false);
});

test("review schema enforces exhaustive provenance, bounded warnings and mandatory review", () => {
  const draft = parse("0 input tokens, 100% batch eligible, 0.1% shared prefix",
    { inputTokens: 0, batchEligible: 100, repeatedPrefix: 0.1 });
  const [row] = draft.workloads;
  expect(row.values).toMatchObject({ inputTokens: 0, outputTokens: null, batchEligible: 100, repeatedPrefix: 0.1 });
  expect(row.provenance.inputTokens).toBe("explicit");
  expect(reviewDraft.safeParse({ ...draft, reviewRequired: false }).success).toBe(false);
  for (const patch of [{ provenance: {} }, ...[{ inputTokens: "missing" }, { task: "explicit" },
    { task: "inferred" }, { name: "uncertain" }].map(p => ({ provenance: { ...row.provenance, ...p } })),
    ...[["x".repeat(97)], ["<script>"], [{}], Array(21).fill("x")].map(warnings => ({ warnings }))])
    expect(reviewDraft.safeParse({ ...draft, workloads: [{ ...row, ...patch }] }).success).toBe(false);
});

test("all twenty distinct rows retain local evidence including overlapping labels", () => {
  const rows = Array.from({ length: maxWorkloads }, (_, i) => ({ name: "App" + i, monthlyRequests: i + 1 }));
  const text = rows.map(r => r.name + ": " + r.monthlyRequests + " monthly requests").join("; ");
  expect(parse(text, ...rows).workloads.map(r => r.values.monthlyRequests)).toEqual(rows.map(r => r.monthlyRequests));
  expect(() => parse(text, ...rows, rows[0])).toThrow();
});

test("swapped models and unanchored drafts cannot borrow evidence from other rows", () => {
  const [a, b, c] = parse("A: GPT-6.3 Astra, 3k monthly requests. B: Gemini 4 Carbon.",
    { name: "A", model: "gemini-4-carbon", monthlyRequests: 3000 },
    { name: "B", model: "gpt-6.3-astra", monthlyRequests: 3000 },
    { model: "unsupported", monthlyRequests: 3000 }).workloads;
  expect(a.values).toMatchObject({ model: null, monthlyRequests: 3000 });
  for (const row of [b, c]) expect(row.provenance).toMatchObject({ model: "missing", monthlyRequests: "missing" });
  expect(c.warnings).toContain("unknown_model");
});

test("shared sentence requires an explicit allocation", () => {
  const rows = [{ name: "Chat", monthlyRequests: 500 }, { name: "Docs", monthlyRequests: 500 }];
  for (const [word, expected] of [["have", null], ["both have", null], ["each have", 500]] as const)
    expect(parse("Chat and Docs " + word + " 500 monthly requests", ...rows)
      .workloads.map(r => r.values.monthlyRequests)).toEqual([expected, expected]);
});

test("two unnamed rows cannot reuse one model mention as separate traffic", () => {
  const row = { model: "gpt-6.3-astra", monthlyRequests: 100 };
  const draft = parse("GPT-6.3 Astra has 100 monthly requests", row, row);
  expect(draft.workloads.map(r => r.values.monthlyRequests)).toEqual([null, null]);
});

test("known limits and zero usage reject the whole draft", () => {
  const model = models["gpt-6.3-astra"];
  for (const counts of [{ inputTokens: 0, outputTokens: 0 }, { outputTokens: model.maxOutput + 1 },
    { inputTokens: model.context, outputTokens: 1 }])
    expect(() => parse(model.id, { model: model.id, ...counts })).toThrow();
});

test("unknown output limit never grants alternative consent", () => {
  const model = "Qwen/Qwen3.5-9B";
  const [row] = parse("Together AI " + model, { model, provider: "Together AI" }).workloads;
  expect(row.values.model).toBe(model);
  expect(row.values).not.toHaveProperty("allowAlternative");
  expect(row.warnings).toEqual(["unknown_output_limit", "alternative_opt_in_required"]);
});
