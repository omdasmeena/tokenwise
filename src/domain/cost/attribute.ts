import { multiply, savings, subtractUsd } from "./money";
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
  const core = stages.map((stage, index) => {
    const current = ranked.find(p => p.strategies.every(s => stages.indexOf(s) <= index)) ?? baseline;
    const result = { stage, key: current.key, before: previous.costs, after: current.costs,
      savings: delta(previous.costs, current.costs) };
    previous = current;
    return result;
  });

  // Fictional capacity scenario only. Take the residual from a qualified
  // provider plan, never a trial, a prior discount or a rounded subtotal.
  const selected = ranked[0] ?? baseline;
  if (selected.status !== "qualified" || previous.key !== selected.key)
    throw new Error("Expected a qualified provider plan at the end of the core waterfall");
  const before = selected.costs;
  const residual = (cost: Costs["peak"]) => subtractUsd(cost, multiply(cost, "0.20"));
  const after = { offPeak: residual(before.offPeak), peak: residual(before.peak) };
  const commitment = { stage: "commitment", key: selected.key, before, after,
    savings: delta(before, after) } as const;
  return [...core, commitment] as const;
}
