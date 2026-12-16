import { expect, test } from "vitest";
import { astra, audit, cacheRow, carbon, deepseek, priced, reviewed, units } from "../fixtures/workloads";

test("a replacement opportunity can earn credit even when only batch wins", () => {
  const row = { ...astra, model: carbon.model, provider: carbon.provider, batchEligible: 100 };
  const r = priced(row, reviewed);
  expect(r.selected.strategies).toEqual(["batch"]);
  expect(r.waterfall[0].key).not.toBe(r.selected.key);
  expect(r.waterfall.map(s => s.savings.peak.usd)).toEqual(["400", "0", "0", "400", "160"]);
});

test("a fixed candidate compared with DeepSeek retains two distinct signed losses", () => {
  const candidate = audit(deepseek, reviewed).plans.find(p =>
    p.strategies.join() === "replacement" && p.allocations[0].id === carbon.model);
  expect(candidate?.savings).toMatchObject({
    offPeak: { loss: true, usd: "-1569" }, peak: { loss: true, usd: "-1338" },
  });
  expect(priced(deepseek, reviewed).selected.strategies).toEqual([]);
});

test("core and five-stage waterfalls independently telescope in both periods", () => {
  for (const row of [astra, { ...cacheRow, batchEligible: 50 }, deepseek]) {
    const r = priced(row, reviewed);
    expect(r.waterfall.map(s => s.stage)).toEqual(["replacement", "routing", "caching", "batch", "commitment"]);
    for (const period of ["offPeak", "peak"] as const) {
      let previous = units(r.baseline.costs[period]);
      let accumulated = BigInt(0);
      for (const step of r.waterfall) {
        expect(units(step.before[period])).toBe(previous);
        const change = units(step.savings[period].usd);
        if (step.stage === "commitment") {
          expect(previous).toBe(units(r.selected.costs[period]));
          expect(accumulated).toBe(units(r.selected.savings[period].usd));
          expect(change * BigInt(5)).toBe(previous);
        }
        previous -= change;
        accumulated += change;
        expect(units(step.after[period])).toBe(previous);
      }
      expect(accumulated).toBe(units(r.baseline.costs[period]) - previous);
    }
  }
});

test("fixed baseline savings use the candidate's matching price period", () => {
  const row = { ...astra, task: "Code Generation" as const };
  const candidate = audit(row).plans.find(p =>
    p.strategies.join() === "replacement" && p.allocations[0].id === deepseek.model);
  expect(candidate).toMatchObject({
    status: "conditional", costs: { offPeak: "198", peak: "396" },
    savings: { offPeak: { usd: "3002" }, peak: { usd: "2804" } },
  });
});
