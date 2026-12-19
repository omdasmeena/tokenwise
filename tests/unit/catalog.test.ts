import { expect, test } from "vitest";
import { checkPricing, checkRecommendation, deepSeekPeriod, isModelAvailable } from "@/domain/catalog/eligibility";
import { evidenceFor } from "@/domain/catalog/evidence";
import { hasRate } from "@/domain/catalog/prices";
import { usage } from "@/domain/cost/price";
import { astra, date } from "../fixtures/workloads";

test("availability never grants a quote for unknown output limits", () => {
  const id = "Qwen/Qwen3.5-9B";
  expect(isModelAvailable("qwen/qwen3.8-27b", true)).toBe(false);
  expect(isModelAvailable(id)).toBe(false);
  expect(isModelAvailable(id, true)).toBe(true);
  expect(checkPricing({ ...usage(astra, id, date), allowAlternative: true }))
    .toEqual({ ok: false, reason: "unknown-output-limit" });
  expect(hasRate({ status: "derived", verification: "estimate", usd: "1" })).toBe(false);
  expect(hasRate({ status: "unverified" })).toBe(false);
});

test("B12 is scoped to general chat and the exact benchmark effort", () => {
  const request = { ...usage(astra, "gemini-4-neon", date), baseline: astra.model,
    task: astra.task, quality: astra.quality, scopeMatches: true, effort: "xHigh" as const };
  expect(evidenceFor(request.id, "Chat")).toMatchObject({
    grade: "Standard", effort: "xHigh", references: ["B12"], confidence: "medium",
  });
  expect(checkRecommendation({ ...request, quality: "Must stay frontier" }).reason).toBe("below-quality-floor");
  expect(evidenceFor(astra.model, "Chat")).toMatchObject({ grade: "Frontier", effort: "Max" });
  expect(checkRecommendation(request).status).toBe("qualified");
  expect(checkRecommendation({ ...request, scopeMatches: false }).reason).toBe("scope-mismatch");
  expect(checkRecommendation({ ...request, effort: "High" }).status).toBe("conditional");
  expect(checkRecommendation({ ...request, task: "RAG / Q&A" }).reason).toBe("insufficient-evidence");
  expect(checkRecommendation({ ...request, id: "claude-opus-5-5", effort: "High",
    quality: "Must stay frontier" }).reason).toBe("below-quality-floor");
});

test("DeepSeek peak windows exclude holidays and use exclusive UTC end times", () => {
  const start = Date.UTC(2026, 11, 15, 1);
  expect(deepSeekPeriod({ utcMilliseconds: start })).toBeNull();
  expect(deepSeekPeriod({ utcMilliseconds: start, chinesePublicHoliday: false })).toBe("peak");
  expect(deepSeekPeriod({ utcMilliseconds: start, chinesePublicHoliday: true })).toBe("off-peak");
  expect(deepSeekPeriod({ utcMilliseconds: Date.UTC(2026, 11, 15, 4) })).toBe("off-peak");
});

test("Astra and Sol input caps apply even when total context still fits", () => {
  for (const id of ["gpt-6.3-astra", "gpt-6.2-sol"] as const) {
    const request = { ...usage(astra, id, date), input: 922000 };
    expect(checkPricing(request).ok).toBe(true);
    expect(checkPricing({ ...request, input: 922001 })).toMatchObject({ ok: false, reason: "input-overflow" });
  }
});

test("batch request and byte caps are enforced separately", () => {
  const u = { ...usage(astra, astra.model, date), mode: "batch" as const };
  const batch = { acceptsDelay: true, windowHours: 24, bytes: 200000000, requests: 50000 };
  expect(checkPricing({ ...u, batch }).ok).toBe(true);
  for (const patch of [{ bytes: 200000001 }, { requests: 50001 }, { acceptsDelay: false }, { windowHours: 12 }])
    expect(checkPricing({ ...u, batch: { ...batch, ...patch } }).ok).toBe(false);
});
