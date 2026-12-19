import { expect, test } from "vitest";
import { currentResult, dashboard, messageFor, rate, scenarios, usd, variable } from "@/lib/dashboard";
import { addUsd, savings } from "@/domain/cost/money";
import { delta } from "@/domain/cost/attribute";
import type { Costs } from "@/domain/cost/price";
import { astra, deepseek, mistral, report, reviewed } from "../fixtures/workloads";

const confirmed = { [astra.id]: reviewed };

test("replacement and commitment preserve the assignment reference case and exact charges", () => {
  const result = report([astra], confirmed);
  expect(variable(result)).toBe(false);
  expect(dashboard(result, "peak")).toMatchObject({
    baseline: "3200", optimized: "1200", extra: { usd: "240" }, final: "960",
    saved: { usd: "2240", percent: { display: "70" } }, annual: "26880",
    annualBaseline: "38400", annualOptimized: "14400", message: "meterline",
    components: [{ label: "Ordinary input", amount: "450" }, { label: "Output", amount: "750" }],
  });
});

test("both endpoints telescope exactly across multiple workloads and match charge totals", () => {
  const result = report([astra, deepseek], confirmed);
  expect(variable(result)).toBe(true);
  for (const period of scenarios) {
    const data = dashboard(result, period);
    if (!data) throw new Error("Expected priced results");
    expect(data.final).toBe(period === "peak" ? "1329.6" : "1144.8");
    let prior = data.baseline;
    for (const step of data.steps) {
      expect(step.before).toBe(prior);
      expect(step.change).toEqual(savings(prior, step.after));
      prior = step.after;
    }
    expect(prior).toBe(data.final);
    expect(data.steps[3].after).toBe(data.optimized);
    expect(data.components?.map(c => c.amount).reduce(addUsd)).toBe(data.optimized);
    expect(addUsd(data.saved.amount, prior)).toBe(data.baseline);
  }
});

test("a period-specific cost increase stays signed in the waterfall", () => {
  const result = report([astra], confirmed);
  const item = result.results[0];
  if (item.status !== "priced") throw new Error("Missing price");
  const [first, second] = item.waterfall;
  const increased: Costs = { ...first.after, peak: "3201" };
  Object.assign(first, { after: increased, savings: delta(first.before, increased) });
  Object.assign(second, { before: increased, savings: delta(increased, second.after) });
  const data = dashboard(result, "peak");
  expect(data?.steps[0].change).toMatchObject({ loss: true, usd: "-1" });
  expect(data?.steps[1].change.usd).toBe("2001");
});

test("incomplete totals never classify or turn unavailable costs into zero", () => {
  expect(dashboard(report([mistral]), "peak")).toBeNull();
  expect(dashboard(report([astra, mistral], confirmed), "peak")).toMatchObject({
    baseline: "3200", optimized: "1200", message: null,
  });
});

test("conditional plans have no effect on qualified totals", () => {
  const result = report([{ ...astra, batchEligible: 100, repeatedPrefix: 100 }]);
  expect(result.results[0]).toMatchObject({ trial: { status: "conditional" } });
  expect(dashboard(result, "peak")).toMatchObject({
    optimized: "3200", qualified: { amount: "0" }, final: "2560", message: "efficient",
  });
});

test("synthetic zero expenditure has no slices or defined reduction percentage", () => {
  const result = report([astra]);
  const item = result.results[0];
  if (!result.total || item.status !== "priced") throw new Error("Expected price");
  const zero: Costs = { offPeak: "0", peak: "0" };
  const unchanged = delta(zero, zero);
  Object.assign(result.total, { baseline: zero, optimized: zero, savings: unchanged });
  Object.assign(result.total.commitment, { final: zero, additional: unchanged, totalSavings: unchanged });
  for (const step of item.waterfall) Object.assign(step, { before: zero, after: zero });
  for (const a of item.selected.allocations) for (const s of a.scenarios)
    Object.assign(s, { ordinaryUsd: "0", readUsd: "0", writeUsd: "0", outputUsd: "0" });
  const data = dashboard(result, "peak");
  if (!data) throw new Error("Missing zero estimate");
  expect(data.components).toEqual([]);
  expect(rate(data.saved)).toBe("Not defined");
  expect(data.annual).toBe("0");
});

test("sub-cent and extreme amounts retain every digit through JSON and formatting", () => {
  const tiny = dashboard(report([{ ...astra, monthlyRequests: 1, inputTokens: 1, outputTokens: 0 }]), "peak");
  const large = dashboard(report(Array.from({ length: 20 }, (_, i) => ({
    ...astra, monthlyRequests: Number.MAX_SAFE_INTEGER, id: "workload-" + (i + 1),
  }))), "peak");
  if (!tiny || !large) throw new Error("Missing values");
  expect(usd(tiny.final)).toBe("$0.0000064");
  expect(usd(large.final)).toBe("$4,611,686,018,427,387.392");
  expect(JSON.parse(JSON.stringify(large))).toEqual(large);
});

test("savings prompts use strict unrounded boundaries and agreement across periods", () => {
  for (const [value, expected] of [["49.999", "alerts"], ["50", "standard"], ["1000", "standard"],
    ["1000.001", "meterline"]] as const)
    expect(messageFor({ offPeak: value, peak: value }, false)).toBe(expected);
  expect(messageFor({ offPeak: "500", peak: "1001" }, false)).toBeNull();
  expect(messageFor({ offPeak: "50", peak: "50" }, true)).toBe("efficient");
  expect(messageFor({ offPeak: "1001", peak: "2000" }, true)).toBe("efficient");
  expect(messageFor({ offPeak: "49.99", peak: "50" }, false)).toBeNull();
});

test("edited or replaced rows cannot show a stale dashboard", () => {
  const rows = [astra];
  const snapshot = { rows, report: report(rows) };
  expect(currentResult(snapshot, rows)).toBe(snapshot);
  expect(currentResult(snapshot, [...rows])).toBeNull();
  expect(currentResult(null, rows)).toBeNull();
});
