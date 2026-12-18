import "server-only";
import { createHash } from "node:crypto";
import { decimal } from "@/domain/catalog/types";
import { addUsd, multiply, savings } from "@/domain/cost/money";
import { dashboard } from "@/lib/dashboard";
import { publicSnapshotV1, type privateSnapshot } from "./snapshot";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

// Zod rebuilds strict objects in schema order after a jsonb round trip.
export function checkedPreview(input: unknown) {
  const view = publicSnapshotV1.parse(input);
  const { totals, workloads } = view;
  if (totals.priced !== workloads.filter(row => row.savings).length) throw new Error("Coverage");
  for (const row of workloads) {
    const count = BigInt(row.monthlyRequests);
    if (String(count * BigInt(row.inputTokens)) !== row.monthlyInputTokens ||
        String(count * BigInt(row.outputTokens)) !== row.monthlyOutputTokens)
      throw new Error("Volume");
  }
  for (const p of ["offPeak", "peak"] as const) {
    const before = decimal(totals.baseline[p]);
    const after = decimal(totals.optimized[p]);
    const final = decimal(totals.withCommitment[p]);
    const qualified = savings(before, after);
    const commitment = savings(after, final);
    let sum = decimal("0");
    for (const row of workloads) {
      if (!row.savings) continue;
      const monthly = decimal(row.savings.monthly[p]);
      if (multiply(monthly, "12") !== row.savings.annual[p]) throw new Error("Annual");
      sum = addUsd(sum, monthly);
    }
    let positive = decimal("0"), negative = decimal("0");
    for (const name of ["replacement", "routing", "caching", "batch"] as const) {
      const delta = totals.deltas[name][p];
      if (delta.startsWith("-")) negative = addUsd(negative, decimal(delta.slice(1)));
      else positive = addUsd(positive, decimal(delta));
    }
    if (qualified.usd !== sum || totals.savings.monthly[p] !== sum ||
        totals.savings.annual[p] !== multiply(sum, "12") || addUsd(sum, negative) !== positive ||
        commitment.loss || commitment.usd !== totals.deltas.commitment[p]) throw new Error("Ledger");
  }
  return { view, hash: digest(JSON.stringify(view)) };
}

export function project(snapshot: ReturnType<typeof privateSnapshot>) {
  const result = snapshot.result_json;
  const summary = result.total ?? result.subtotal;
  const low = dashboard(result, "offPeak"), high = dashboard(result, "peak");
  if (!summary || !low || !high) return null;
  const delta = (i: number) => ({ offPeak: low.steps[i].change.usd, peak: high.steps[i].change.usd });
  const saved = (monthly: typeof summary.baseline) => ({
    monthly, annual: { offPeak: multiply(monthly.offPeak, "12"), peak: multiply(monthly.peak, "12") },
  });
  return checkedPreview({
    version: snapshot.snapshot_version, catalogVersion: snapshot.catalog_version,
    engineVersion: snapshot.engine_version, evaluationDate: snapshot.evaluation_date,
    workloads: result.results.map((item, index) => {
      const row = result.report.rows[index];
      const selected = item.status === "priced" ? item.selected : null;
      const proposed = new Map(selected?.allocations.map(a => [a.id, { model: a.id, provider: a.provider }]));
      return {
        current: { provider: row.provider, model: row.model }, proposed: [...proposed.values()],
        monthlyRequests: Number(row.requests), inputTokens: row.averageInput, outputTokens: row.averageOutput,
        monthlyInputTokens: row.inputTokens, monthlyOutputTokens: row.outputTokens,
        easyPercent: selected?.routing?.percent ?? null,
        savings: item.status === "priced" ? saved({
          offPeak: savings(item.baseline.costs.offPeak, item.selected.costs.offPeak).amount,
          peak: savings(item.baseline.costs.peak, item.selected.costs.peak).amount,
        }) : null,
      };
    }),
    totals: {
      priced: summary.priced, baseline: summary.baseline, optimized: summary.optimized,
      withCommitment: summary.commitment.final,
      savings: saved({ offPeak: summary.savings.offPeak.amount, peak: summary.savings.peak.amount }),
      deltas: { replacement: delta(0), routing: delta(1), caching: delta(2), batch: delta(3), commitment: delta(4) },
    },
  });
}
