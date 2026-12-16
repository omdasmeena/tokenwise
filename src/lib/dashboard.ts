import type { Decimal } from "@/domain/catalog/types";
import type { Estimate } from "@/domain/cost/estimate";
import { addUsd, compareUsd, multiply, savings } from "@/domain/cost/money";
import { stages } from "@/domain/cost/plans";
import { periods, type Costs } from "@/domain/cost/price";

export type Period = keyof Costs;
export function usd(value: Decimal) {
  const [whole, fraction = ""] = value.split(".");
  return "$" + BigInt(whole).toLocaleString("en-US") + "." + fraction.padEnd(2, "0");
}

export function rate(change: ReturnType<typeof savings>) {
  return change.percent ? change.percent.display + "%" : "Not defined";
}

export function currentResult<T extends { rows: unknown }>(snapshot: T | null, rows: unknown) {
  return snapshot?.rows === rows ? snapshot : null;
}

export function messageFor(total: Costs, efficient: boolean) {
  if (efficient) return "efficient";
  const classify = (value: Decimal) => compareUsd(value, "1000") > 0 ? "meterline"
    : compareUsd(value, "50") < 0 ? "alerts" : "standard";
  const first = classify(total.offPeak);
  return first === classify(total.peak) ? first : null;
}

export function variable(result: Estimate) {
  return result.report.rows.some(r => r.quote.kind === "range") ||
    result.results.some(r => r.status === "priced" && (
      r.waterfall.some(s => s.after.peak !== s.after.offPeak) ||
      r.recommendations.some(p => p.costs.peak !== p.costs.offPeak) ||
      r.trial?.costs.peak !== r.trial?.costs.offPeak
    ));
}

const stageLabels = {
  replacement: "Model replacement", routing: "Intelligent routing", caching: "Prompt caching",
  batch: "Batch processing", commitment: "Meterline · hypothetical",
};

const parts = [
  ["ordinaryUsd", "Ordinary input"], ["readUsd", "Cached reads"],
  ["writeUsd", "Cache writes"], ["outputUsd", "Output"],
] as const;

export function dashboard(result: Estimate, period: Period) {
  const summary = result.total ?? result.subtotal;
  if (!summary) return null;
  const priced = result.results.filter(r => r.status === "priced");
  const { commitment } = summary;
  const baseline = summary.baseline[period];
  const optimized = summary.optimized[period];
  const final = commitment.final[period];
  const saved = commitment.totalSavings[period];
  const sum = (values: Decimal[]) => values.reduce<Decimal>(addUsd, "0");

  // Aggregate successive engine endpoints. Independent plan comparisons never enter this ledger.
  const steps = [...stages, "commitment" as const].map((stage, i) => {
    const before = sum(priced.map(r => r.waterfall[i].before[period]));
    const after = sum(priced.map(r => r.waterfall[i].after[period]));
    return { label: stageLabels[stage], before, after, change: savings(before, after) };
  });
  const periodName = period === "peak" ? "peak" : "off-peak";
  const charges = priced.flatMap(r => r.selected.allocations.map(a =>
    a.scenarios.find(s => s.band.period === "all" || s.band.period === periodName)));
  const components = charges.some(c => !c) ? [] : parts.map(([key, label]) => ({
    label, amount: sum(charges.flatMap(c => c ? [c[key]] : [])),
  })).filter(c => compareUsd(c.amount, "0") > 0);

  const efficient = priced.every(r => !r.selected.strategies.length);
  return {
    baseline, optimized, final, saved, extra: commitment.additional[period],
    qualified: summary.savings[period], annual: multiply(saved.amount, "12"),
    annualBaseline: multiply(baseline, "12"), annualOptimized: multiply(optimized, "12"),
    steps, components: compareUsd(sum(components.map(c => c.amount)), optimized) === 0 ? components : null,
    message: result.total ? messageFor({
      offPeak: commitment.totalSavings.offPeak.amount, peak: commitment.totalSavings.peak.amount,
    }, efficient) : null,
  };
}

export type Dashboard = NonNullable<ReturnType<typeof dashboard>>;
export const scenarios = periods;
