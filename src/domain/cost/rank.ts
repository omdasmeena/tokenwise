import { compareUsd } from "./money";
import { cheaper, stages, type Plan } from "./plans";
import type { Costs } from "./price";

export function bounds(c: Costs) {
  return compareUsd(c.offPeak, c.peak) <= 0 ? [c.offPeak, c.peak] as const : [c.peak, c.offPeak] as const;
}

// Minimize worst expenditure, then best expenditure, then operational
// complexity. ASCII model keys make ties independent of runtime locale.
function compare(a: Plan, b: Plan) {
  const [lo, hi] = bounds(a.costs);
  const [otherLo, otherHi] = bounds(b.costs);
  return compareUsd(hi, otherHi) || compareUsd(lo, otherLo) ||
    a.strategies.length - b.strategies.length || a.allocations.length - b.allocations.length ||
    (a.key === b.key ? 0 : a.key < b.key ? -1 : 1);
}

// Keep the cheapest qualified configuration for each distinct model assignment.
// Processing on the incumbent is reported separately, never as a new model.
function shortlist(qualified: Plan[]) {
  const seen = new Set<string>();
  const choices = [];
  for (const plan of qualified) {
    if (!plan.allocations.some(a => a.id !== plan.original)) continue;
    const identity = JSON.stringify([...new Set(plan.allocations.map(a =>
      JSON.stringify([a.segment, a.provider, a.id])))].sort());
    if (seen.has(identity)) continue;
    seen.add(identity);
    const { key, strategies, assumptions, routing, costs, savings, review, status } = plan;
    choices.push({ key, strategies, assumptions, routing, costs, savings, review, status,
      allocations: plan.allocations.map(a => ({
        id: a.id, provider: a.provider, revision: a.revision, segment: a.segment,
        mode: a.mode, requests: a.requests, assessment: a.assessment, sources: a.sources,
        ordinary: a.ordinary, reads: a.reads, writes: a.writes, output: a.output, cache: a.cache,
      })),
    });
    if (choices.length === 3) break;
  }
  return choices;
}

export type Recommendation = ReturnType<typeof shortlist>[number];

export function rank(plans: Plan[]) {
  const baseline = plans.find(p => !p.strategies.length);
  if (!baseline) throw new Error("Missing no-change plan");
  const beneficial = plans.filter(p => cheaper(p.costs, baseline.costs)).sort(compare);
  const single = (trials: boolean) => beneficial.find(p => !p.routing &&
    (trials || p.status === "qualified")) ?? baseline;
  const best = single(false);
  const trial = single(true);
  // A split must improve on the strongest feasible single, including the
  // same-model options. Keep dominated routes available for audit only.
  const qualified = beneficial.filter(p => p.status === "qualified" &&
    (!p.routing || cheaper(p.costs, best.costs)));
  const conditional = beneficial.filter(p => p.status === "conditional" &&
    (!p.routing || cheaper(p.costs, trial.costs)));
  // One single-strategy example per stage, with qualified options first.
  // Dominated splits are comparisons only and never enter the ranked lists.
  const standalone = stages.flatMap(stage => {
    const matches = (p: Plan) => p.strategies.length === 1 && p.strategies[0] === stage;
    const plan = qualified.find(matches) ?? conditional.find(matches) ?? beneficial.find(matches);
    if (!plan) return [];
    return [{
      stage, key: plan.key, costs: plan.costs, status: plan.status,
      comparisonOnly: !qualified.includes(plan) && !conditional.includes(plan),
      assumptions: plan.assumptions,
      destinations: plan.allocations.map(a => ({
        id: a.id, provider: a.provider, revision: a.revision, segment: a.segment,
        mode: a.mode, requests: a.requests, cache: a.cache, assessment: a.assessment,
        references: a.sources.map(s => s.ref),
      })),
    }];
  });
  return { baseline, qualified, conditional, standalone, recommendations: shortlist(qualified), selected: qualified[0] ?? baseline };
}
