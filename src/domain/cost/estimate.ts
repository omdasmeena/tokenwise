import { workloadsSchema } from "@/contracts/workloadSchema";
import { calculateBaseline } from "./baseline";
import { buildPlans, type Review } from "./plans";
import { rank } from "./rank";
import { delta, waterfall } from "./attribute";
import { sumCosts } from "./price";

export function estimate(input: unknown, date: string, reviews: Readonly<Record<string, Review>> = {}) {
  const report = calculateBaseline(input, date);
  if (report.status === "invalid") return report;
  const rows = workloadsSchema.parse(input);
  const results = rows.map((row, index) => {
    const quote = report.rows[index].quote;
    if (quote.kind === "unavailable")
      return { status: "unavailable", reason: quote.reason, message: quote.message, id: row.id } as const;
    const search = buildPlans(row, date, reviews[row.id]);
    const original = search?.plans.find(p => !p.strategies.length);
    if (!search || !original || !quote.scenarios.every(s => {
      const { peak, offPeak } = original.costs;
      if (s.terms.period === "all") return peak === s.totalUsd && offPeak === s.totalUsd;
      return (s.terms.period === "peak" ? peak : offPeak) === s.totalUsd;
    })) return { status: "unavailable", reason: "pricing-mismatch",
      message: "Unable to reproduce the baseline schedule. Check the catalog.", id: row.id } as const;
    const ranked = rank(search.plans);
    const exclusions = search.exclusions;
    if (!ranked.qualified.length) exclusions.push({ id: row.model, code: "no-improvement",
      message: "No qualified plan reduces cost in every pricing period. Keep the current model." });
    if (search.plans.some(p => p.routing) && ![...ranked.qualified, ...ranked.conditional].some(p => p.routing))
      exclusions.push({ id: row.model, code: "routing-dominated",
        message: "Routing does not beat a single-model plan in every period." });
    // Keep the exhaustive audit in buildPlans. Only selected allocations
    // and the leading trial need complete rate records in the view.
    return { status: "priced", id: row.id, routing: search.routing, exclusions,
      baseline: { costs: ranked.baseline.costs },
      selected: ranked.selected, trial: ranked.conditional[0] ?? null,
      standalone: ranked.standalone, recommendations: ranked.recommendations,
      waterfall: waterfall(ranked.baseline, ranked.qualified),
    } as const;
  });
  const priced = results.filter(r => r.status === "priced");
  const baseline = sumCosts(priced.map(r => r.baseline.costs));
  const optimized = sumCosts(priced.map(r => r.selected.costs));
  // Aggregate the already discounted endpoints. Never discount the sum again.
  const final = sumCosts(priced.map(r => r.waterfall[r.waterfall.length - 1].after));
  const summary = {
    baseline, optimized, savings: delta(baseline, optimized), priced: priced.length,
    commitment: {
      hypothetical: true, final, additional: delta(optimized, final),
      totalSavings: delta(baseline, final),
    },
  };
  return { status: "estimated", report, results,
    total: priced.length === rows.length ? summary : null,
    subtotal: priced.length && priced.length < rows.length ? summary : null,
  } as const;
}

export type Estimate = Extract<ReturnType<typeof estimate>, { status: "estimated" }>;
