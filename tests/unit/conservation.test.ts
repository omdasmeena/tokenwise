import { expect, test } from "vitest";
import type { ValidatedWorkload } from "@/contracts/workloadSchema";
import { rank } from "@/domain/cost/rank";
import type { Rate } from "@/domain/catalog/types";
import { astra, audit, cacheRow, deepseek, reviewed, units } from "../fixtures/workloads";

const large = {
  ...astra, monthlyRequests: Number.MAX_SAFE_INTEGER, inputTokens: 10000,
  batchEligible: 33.3, repeatedPrefix: 75.4,
};
const fixtures: ValidatedWorkload[] = [
  { ...cacheRow, batchEligible: 50 }, large, { ...large, task: "Code Generation" },
  { ...large, provider: deepseek.provider, model: deepseek.model },
  { ...large, monthlyRequests: 7 }, astra,
];

// Independent accounting in 10^-18 dollars. Keep the million-token
// divisor on the other side of the equality, avoiding division or rounding.
function charge(tokens: string, rate?: Rate) {
  if (tokens === "0") return BigInt(0);
  if (!rate || !("usd" in rate)) throw new Error("Missing billable rate");
  return BigInt(tokens) * units(rate.usd);
}

test("all generated plans conserve traffic and reconcile both period ledgers", () => {
  let checked = 0;
  let fourStrategies = false;
  for (const row of fixtures) {
    const { plans } = audit(row, { ...reviewed, task: row.task });
    const base = plans.find(p => p.strategies.length === 0);
    if (!base) throw new Error("Missing unchanged plan");
    const ranked = rank(plans);
    for (const candidate of ranked.recommendations) {
      expect(candidate.status).toBe("qualified");
      for (const period of ["offPeak", "peak"] as const) {
        expect(units(candidate.costs[period])).toBeLessThan(units(base.costs[period]));
      }
    }
    const total = BigInt(row.monthlyRequests);
    const tenths = BigInt(row.batchEligible.toFixed(1).replace(".", ""));
    for (const plan of plans) {
      checked++;
      fourStrategies ||= plan.strategies.length === 4;
      const where = [row.model, row.task, row.monthlyRequests, plan.key].join(" / ");
      if (plan.status === "qualified") {
        expect(plan.allocations.some(a => a.cache || a.assessment.status === "conditional"), where).toBe(false);
      }
      let requests = BigInt(0);
      let batch = BigInt(0);
      const ledger = { offPeak: BigInt(0), peak: BigInt(0) };
      for (const g of plan.allocations) {
        const n = BigInt(g.requests);
        requests += n;
        if (g.mode === "batch") batch += n;
        for (const value of [g.ordinary, g.reads, g.writes, g.output])
          expect(BigInt(value), where).toBeGreaterThanOrEqual(BigInt(0));
        expect(n, where).toBeGreaterThan(BigInt(0));
        expect(BigInt(g.ordinary) + BigInt(g.reads) + BigInt(g.writes), where)
          .toBe(n * BigInt(row.inputTokens));
        expect(BigInt(g.output), where).toBe(n * BigInt(row.outputTokens));
        for (const period of ["offPeak", "peak"] as const) {
          const label = period === "peak" ? "peak" : "off-peak";
          const matches = g.scenarios.filter(s => s.band.period === "all" || s.band.period === label);
          expect(matches, where).toHaveLength(1);
          const { band } = matches[0];
          expect(band.mode, where).toBe(g.mode);
          const write = Object.entries(band.writes).find(([ttl]) => ttl === g.cache?.lifetime)?.[1];
          const billed = charge(g.ordinary, band.input) + charge(g.reads, band.hit)
            + charge(g.writes, write) + charge(g.output, band.output);
          expect(units(g.costs[period]) * BigInt(1000000), where).toBe(billed);
          ledger[period] += billed;
        }
      }
      expect(requests, where).toBe(total);
      expect(batch, where).toBe(plan.strategies.includes("batch") ? total * tenths / BigInt(1000) : BigInt(0));
      for (const period of ["offPeak", "peak"] as const) {
        const expenditure = units(plan.costs[period]);
        expect(expenditure, where).toBeGreaterThanOrEqual(BigInt(0));
        expect(expenditure * BigInt(1000000), where).toBe(ledger[period]);
        expect(units(plan.savings[period].usd), where).toBe(units(base.costs[period]) - expenditure);
      }
    }
  }
  expect(fourStrategies).toBe(true);
  // Detect a large loss of discovery coverage without freezing every candidate.
  expect(checked).toBeGreaterThanOrEqual(280);
});
