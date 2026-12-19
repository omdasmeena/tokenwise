import type { PublicSnapshotV1 } from "@/server/reports/snapshot";
import { decimal } from "@/domain/catalog/types";
import { usd } from "@/lib/dashboard";

const money = (value: string) => value.startsWith("-") ? "-" + usd(decimal(value.slice(1))) : usd(decimal(value));
const adjustments = ["replacement", "routing", "caching", "batch", "commitment"] as const;

export function PublicReport({ view, preview = false }: { view: PublicSnapshotV1; preview?: boolean }) {
  const Heading = preview ? "h4" : "h2";
  const Subheading = preview ? "h5" : "h3";
  const { workloads, totals } = view;
  const varied = [totals.baseline, totals.optimized, totals.withCommitment, ...Object.values(totals.deltas),
    ...workloads.flatMap(w => w.savings ? [w.savings.monthly] : [])].some(a => a.peak !== a.offPeak);
  const periods = varied ? ["offPeak", "peak"] as const : ["offPeak"] as const;
  return <div className="space-y-4 wrap-anywhere tabular-nums">
    <p className="hint">USD · {view.evaluationDate} · Catalog {view.catalogVersion} · Engine {view.engineVersion}</p>
    {totals.priced < workloads.length && <p className="warning">Partial subtotal for {totals.priced} of {workloads.length} workloads.
      Unpriced usage is excluded.</p>}
    <div className={varied ? "grid gap-4 md:grid-cols-2" : ""}>
      {periods.map(p => <section key={p} className="min-w-0 rounded-xl bg-slate-50 p-4">
        <Heading className="font-semibold">{varied ? p === "peak" ? "All peak" : "All off-peak" : "Monthly estimate"}</Heading>
        <dl className="mt-3 space-y-2 text-sm">
          {[
            ["Current monthly spend", totals.baseline[p]], ["Qualified optimized spend", totals.optimized[p]],
            ["Estimated monthly savings", totals.savings.monthly[p]], ["Annualized savings", totals.savings.annual[p]],
            ["With hypothetical commitment", totals.withCommitment[p]],
          ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3">
            <dt>{label}</dt><dd className="font-semibold text-violet-900">{money(value)}</dd>
          </div>)}
        </dl>
        <Subheading className="mt-4 font-medium">Marginal monthly savings</Subheading>
        <dl className="text-sm">{adjustments.map(key => <div className="flex flex-wrap justify-between gap-x-3" key={key}>
          <dt className="capitalize">{key}{key === "commitment" && " (hypothetical)"}</dt>
          <dd>{money(totals.deltas[key][p])}</dd>
        </div>)}</dl>
      </section>)}
    </div>
    <p className="hint">Qualified savings exclude conditional trials and the separate hypothetical 20% commitment.
      Marginal changes show successive opportunities and cannot be added to total savings.
      Annual figures assume unchanged usage and pricing. Actual rates, timing and quality may vary.</p>
    {workloads.map((row, i) => {
      const saved = row.savings;
      return <section key={i} className="border-t border-slate-200 pt-3 text-sm">
      <Heading className="font-semibold">Workload {i + 1}</Heading>
      <p>Current · {row.current.provider} / {row.current.model}</p>
      {row.proposed.map(a => <p key={a.model}>Qualified · {a.provider} / {a.model}</p>)}
      {row.easyPercent !== null && <p>Assumed easy requests · {row.easyPercent}%</p>}
      <p>{row.monthlyRequests} requests/month · {row.inputTokens} input and {row.outputTokens} output tokens/request</p>
      <p>Monthly tokens · {row.monthlyInputTokens} input · {row.monthlyOutputTokens} output</p>
      {saved ? periods.map(p => <p key={p} className="text-teal-800">
        {varied && (p === "peak" ? "Peak · " : "Off-peak · ")}
        Estimated savings {money(saved.monthly[p])}/month · {money(saved.annual[p])}/year
      </p>) : <p>Pricing unavailable</p>}
    </section>;
    })}
  </div>;
}
