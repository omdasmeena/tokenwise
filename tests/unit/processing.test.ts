import { expect, test } from "vitest";
import { priceGroup } from "@/domain/cost/price";
import { astra, audit, cacheRow, carbon, date, deepseek, report, reviewed } from "../fixtures/workloads";

test("zero shares generate neither caching nor batch groups", () => {
  const { plans } = audit(astra);
  expect(plans.every(p => p.allocations.every(a => !a.cache && a.mode === "standard"))).toBe(true);
});

test("prefix share floors to 1023 below the Astra minimum", () => {
  const row = { ...cacheRow, inputTokens: 2047 };
  expect(priceGroup(row, row.model, date, BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "short-prefix" });
});

test("standalone caching at 1024 tokens substitutes reads and writes exactly once", () => {
  const { plans } = audit(cacheRow);
  const cache = plans.find(p => p.strategies.join() === "caching");
  expect(cache).toMatchObject({
    status: "conditional", costs: { peak: "0.0700672" }, savings: { peak: { usd: "0.0114688" } },
    allocations: [{ ordinary: "4096", reads: "2048", writes: "2048", output: "400",
      scenarios: [{ ordinaryUsd: "0.032768", readUsd: "0.0008192", writeUsd: "0.02048", outputUsd: "0.016" }] }],
  });
  expect(report([cacheRow]).total).toMatchObject({
    baseline: { peak: "0.081536" }, optimized: { peak: "0.081536" }, savings: { peak: { usd: "0" } },
  });
});

test("an odd request misses and implicit Google misses use ordinary pricing", () => {
  expect(priceGroup(cacheRow, astra.model, date, BigInt(3), "standard", true))
    .toMatchObject({ ok: true, reads: "1024", writes: "2048", ordinary: "3072" });
  const google = { ...carbon, inputTokens: 8192, outputTokens: 100, repeatedPrefix: 50 };
  expect(priceGroup(google, carbon.model, date, BigInt(4), "standard", true)).toMatchObject({
    ok: true, writes: "0", ordinary: "24576", reads: "8192", costs: { peak: "0.1079424" },
  });
  expect(priceGroup(google, carbon.model, "2027-01-12", BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "cache-revalidation-required" });
});

test("DeepSeek rejects unverified cache charges and unavailable batch processing", () => {
  expect(priceGroup({ ...deepseek, repeatedPrefix: 100 }, deepseek.model, date, BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "cache-unverified" });
  expect(priceGroup(deepseek, deepseek.model, date, BigInt(4), "batch", false))
    .toMatchObject({ ok: false, code: "unsupported-mode" });
});

test.each([[50, "2400"], [100, "1600"]] as const)("Astra at %i%% batch requires operational confirmation", (batchEligible, cost) => {
  const row = { ...astra, batchEligible };
  for (const batchWindow of [false, true]) {
    const { plans } = audit(row, { task: row.task, batchWindow });
    expect(plans.find(p => p.strategies.join() === "batch")).toMatchObject({
      status: batchWindow ? "qualified" : "conditional", costs: { peak: cost },
    });
  }
});

test("three requests at 50% leave two standard requests", () => {
  const plan = audit({ ...astra, monthlyRequests: 3, batchEligible: 50 }, reviewed)
    .plans.find(p => p.strategies.join() === "batch");
  expect(plan).toMatchObject({ costs: { peak: "0.08" },
    allocations: [{ mode: "standard", requests: "2" }, { mode: "batch", requests: "1" }] });
});

test("joint tariffs price both groups without stacking independent savings", () => {
  const { plans } = audit({ ...cacheRow, batchEligible: 50 }, reviewed);
  const both = plans.find(p => p.strategies.join() === "caching,batch" && p.allocations.every(a => a.cache));
  expect(both).toMatchObject({
    status: "conditional", costs: { peak: "0.0525504" }, savings: { peak: { usd: "0.0289856" } },
    allocations: [{ mode: "standard", costs: { peak: "0.0350336" } },
      { mode: "batch", costs: { peak: "0.0175168" } }],
  });
});
