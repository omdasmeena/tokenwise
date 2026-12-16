import { expect, test } from "vitest";
import { astra, deepseek, mistral, report, reviewed } from "../fixtures/workloads";

test.each([
  { name: "A replacement", review: reviewed, batchEligible: 0,
    optimized: "1200", extra: "240", final: "960", saved: "2240", percent: "70" },
  { name: "B partial batch", review: { task: astra.task, batchWindow: true }, batchEligible: 50,
    optimized: "2400", extra: "480", final: "1920", saved: "1280", percent: "40" },
  { name: "C unchanged", review: { task: astra.task }, batchEligible: 0,
    optimized: "3200", extra: "640", final: "2560", saved: "640", percent: "20" },
])("$name discounts residual qualified expenditure once", fixture => {
  const result = report([{ ...astra, batchEligible: fixture.batchEligible }], { [astra.id]: fixture.review });
  expect(result.total).toMatchObject({
    baseline: { peak: "3200" }, optimized: { peak: fixture.optimized },
    commitment: { hypothetical: true, additional: { peak: { usd: fixture.extra } },
      final: { peak: fixture.final, offPeak: fixture.final },
      totalSavings: { peak: { usd: fixture.saved, percent: { display: fixture.percent } } } },
  });
});

test("D keeps peak and off-peak commitment amounts paired", () => {
  expect(report([deepseek]).total).toMatchObject({
    optimized: { offPeak: "231", peak: "462" },
    commitment: { additional: { offPeak: { usd: "46.2" }, peak: { usd: "92.4" } },
      final: { offPeak: "184.8", peak: "369.6" } },
  });
});

test("unverified replacement, cache and batch trials never reduce the commitment base", () => {
  const r = report([{ ...astra, batchEligible: 100, repeatedPrefix: 100 }]);
  expect(r.results[0]).toMatchObject({ trial: { status: "conditional" }, selected: { strategies: [] } });
  expect(r.total).toMatchObject({ savings: { peak: { usd: "0" } }, commitment: { final: { peak: "2560" } } });
});

test("aggregate the discounted rows once and expose only priced subtotals when incomplete", () => {
  const reviews = { [astra.id]: reviewed };
  const complete = report([astra, deepseek], reviews);
  expect(complete.total?.commitment.final).toEqual({ offPeak: "1144.8", peak: "1329.6" });
  const partial = report([astra, deepseek, mistral], reviews);
  expect(partial.total).toBeNull();
  expect(partial.subtotal).toEqual(complete.total);
  expect(report([mistral])).toMatchObject({ total: null, subtotal: null });
});

test("sub-cent calculations and extreme aggregates are reproducible JSON", () => {
  expect(report([{ ...astra, monthlyRequests: 1, inputTokens: 1, outputTokens: 0 }])
    .total?.commitment.final.peak).toBe("0.0000064");
  const rows = Array.from({ length: 20 }, (_, i) => ({
    ...astra, id: "workload-" + (i + 1), monthlyRequests: Number.MAX_SAFE_INTEGER,
  }));
  const output = report(rows);
  expect(output.total?.commitment.final.peak).toBe("4611686018427387.392");
  expect(JSON.parse(JSON.stringify(output))).toEqual(report(rows));
});
