import type { Baseline } from "@/domain/cost/baseline";
import { headlineUsd } from "@/domain/cost/money";

type Usage = Pick<Baseline, "requests" | "inputTokens" | "outputTokens">;

function Volumes({ usage }: { usage: Usage }) {
  return <dl className="my-4 grid gap-3 sm:grid-cols-3">
    {(["requests", "inputTokens", "outputTokens"] as const).map((key, index) =>
      <div key={key}>
        <dt className="hint">{["Requests", "Input tokens", "Output tokens"][index]}</dt>
        <dd className="font-medium">{BigInt(usage[key]).toLocaleString("en-US")}</dd>
      </div>)}
  </dl>;
}

export function BaselineResults({ report }: { report: Baseline }) {
  const amount = report.total ?? report.subtotal;
  const range = amount?.kind === "range";
  const headline = amount && headlineUsd(amount.minUsd, amount.maxUsd);
  const label = report.total ? "Estimated monthly baseline" :
    report.subtotal ? "Partial monthly subtotal" : "Monthly baseline unavailable";

  return <section aria-labelledby="baseline" className="mt-8 space-y-4 wrap-anywhere tabular-nums">
    <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5 sm:p-7">
      <h2 id="baseline" tabIndex={-1} className="scroll-mt-6 text-lg font-semibold">
        {label}{range && " range"}
      </h2>
      {amount && headline && <>
        <p className="my-2 text-2xl font-bold tracking-tight text-violet-900 sm:text-3xl">
          {headline.text} {report.currency}
        </p>
        <p className="hint">{headline.exact ? "Exact amount shown" :
          <>Shown to the nearest cent · Exact sum ${amount.minUsd}
            {range && amount.minUsd !== amount.maxUsd && <> to ${amount.maxUsd}</>}</>}</p>
        {range && amount.minUsd === amount.maxUsd && <p className="hint">Both periods cost the same.</p>}
      </>}
      <p className="mt-3 text-sm">{report.priced} of {report.rows.length} workloads priced.
        {report.unavailable > 0 && " Unpriced workloads are excluded from costs. No complete total is available."}</p>
      <h3 className="mt-5 font-semibold">Monthly usage across all workloads</h3>
      <Volumes usage={report} />
      <div className="space-y-1 border-t border-violet-200 pt-4 text-sm text-slate-700">
        <p>Catalog {report.catalogVersion} · {report.currency} per {report.unit}</p>
        <p>Pricing observed {report.observedOn} · Evaluated {report.evaluationDate} (UTC)</p>
        {report.assumptions.map(note => <p key={note}>{note}</p>)}
      </div>
    </div>
    {report.rows.map((row, i) => <article key={row.id}
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h3 className="font-semibold">Workload {i + 1}{row.name && " · " + row.name}</h3>
      <p className="hint">{row.provider} · {row.modelName} ({row.apiId})</p>
      <Volumes usage={row} />
      {row.quote.kind === "unavailable" ?
        <p className="warning">Unavailable · {row.quote.message}</p> :
        <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
          {row.quote.scenarios.map(s => <div key={s.terms.period}
            className="space-y-1 rounded-xl bg-slate-50 p-4 text-sm">
            <h4 className="font-semibold">{s.terms.period === "all" ? "Standard" :
              s.terms.period === "peak" ? "All peak" : "All off-peak"} · ${s.totalUsd} / month</h4>
            <p className="hint">Input band per request · {s.terms.minInput}
              {s.terms.maxInput === null ? "+ tokens" : " to " + s.terms.maxInput + " tokens"}</p>
            <p>Input at ${s.inputRate.usd} / million · ${s.inputUsd}</p>
            <p>Output at ${s.outputRate.usd} / million · ${s.outputUsd}</p>
          </div>)}
        </div>}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-violet-800">Model sources (links open in a new tab)</summary>
        {row.sources.map(source => <a key={source.id} className="mt-2 block underline"
          target="_blank" rel="noopener noreferrer" href={source.url}>{source.id} · {source.url}<span className="sr-only"> (opens in a new tab)</span></a>)}
      </details>
    </article>)}
  </section>;
}
