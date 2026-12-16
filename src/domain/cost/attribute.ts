import { savings } from "./money";
import { stages, type Plan } from "./plans";
import type { Costs } from "./price";

export function delta(before: Costs, after: Costs) {
  return { offPeak: savings(before.offPeak, after.offPeak), peak: savings(before.peak, after.peak) };
}

// Retain the no-change option and all earlier strategies. Use the same
// ranked feasible set throughout. Signed per-period changes telescope
// even when switching to a lower worst case raises one period's cost.
export function waterfall(baseline: Plan, ranked: Plan[]) {
  let previous = baseline;
  return stages.map((stage, index) => {
    const current = ranked.find(p => p.strategies.every(s => stages.indexOf(s) <= index)) ?? baseline;
    const result = { stage, key: current.key, before: previous.costs, after: current.costs,
      savings: delta(previous.costs, current.costs) };
    previous = current;
    return result;
  });
}
