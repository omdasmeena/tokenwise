import { expect, test } from "vitest";
import { workloadSchema, workloadsSchema } from "@/contracts/workloadSchema";
import { astra } from "../fixtures/workloads";

test("normalizes valid draft strings without treating blanks as zero", () => {
  expect(workloadSchema.parse({ ...astra, monthlyRequests: "3", inputTokens: "0", repeatedPrefix: ".5" }))
    .toMatchObject({ monthlyRequests: 3, inputTokens: 0, repeatedPrefix: 0.5 });
});

test.each([
  { provider: "Google" }, { model: "unknown" }, { task: "Other" }, { quality: "Cheap" },
  { provider: "Groq", model: "qwen/qwen3.8-27b" }, { allowAlternative: "true" },
  { monthlyRequests: 0 }, { monthlyRequests: Number.MAX_SAFE_INTEGER + 1 },
  { inputTokens: "" }, { inputTokens: "1e3" }, { outputTokens: -1 }, { outputTokens: 1.5 },
  { inputTokens: 0, outputTokens: 0 }, { inputTokens: 1050000 }, { outputTokens: 128001 },
  { repeatedPrefix: 0.01 }, { batchEligible: 101 }, { repeatedPrefix: -1 }, { price: 0 },
])("rejects invalid workload override %j", patch => {
  expect(workloadSchema.safeParse({ ...astra, ...patch }).success).toBe(false);
});

test("Together AI requires explicit consent even for an otherwise valid row", () => {
  const alternative = { ...astra, provider: "Together AI", model: "Qwen/Qwen3.5-9B" };
  expect(workloadSchema.safeParse(alternative).success).toBe(false);
  expect(workloadSchema.safeParse({ ...alternative, allowAlternative: true }).success).toBe(true);
});

test("accepts 1–20 unique IDs and rejects empty, duplicate or oversized collections", () => {
  const rows = Array.from({ length: 21 }, (_, i) => ({ ...astra, id: "workload-" + (i + 1) }));
  expect(workloadsSchema.parse(rows.slice(0, 20))).toHaveLength(20);
  for (const input of [[], [astra, astra], rows])
    expect(workloadsSchema.safeParse(input).success).toBe(false);
});
