import { ShareReport } from "@/components/conversion/ShareReport";
import { LeadForm, type LeadContext } from "@/components/conversion/LeadForm";
import dynamic from "next/dynamic";
import { useLayoutEffect, useState } from "react";
import type { Estimate } from "@/domain/cost/estimate";
import { savings } from "@/domain/cost/money";
import { dashboard, rate, scenarios, usd, variable, type Dashboard, type Period } from "@/lib/dashboard";
import { Recommendations } from "./Recommendations";
import type { Mark } from "./Plot";

const Plot = dynamic(() => import("./Plot"), { ssr: false, loading: () => <div className="h-[204px]" /> });
const colors = ["#475569", "#6346cb", "#087767", "#b45309"];
const periodLabel = { offPeak: "All off-peak", peak: "All peak" };

function Figure({ title, kind, marks, partial }: {
  title: string; kind: "comparison" | "waterfall" | "mix"; marks: Mark[]; partial: boolean;
}) {
  return <figure className={"card " + (kind === "waterfall" ? "md:col-span-2" : "")}>
    <figcaption className="mb-3 font-semibold">{title}{partial && " · Partial subtotal"}</figcaption>
    <div className={kind === "waterfall" ? "grid items-center gap-4 lg:grid-cols-2" : ""}>
      <Plot marks={marks} kind={kind} />
      <ol className="mt-2 space-y-2 text-sm">
        {marks.map((m, i) => <li key={m.label} className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="flex items-center gap-2">
            <span style={{ background: m.fill }} className="inline-grid size-5 shrink-0 place-items-center rounded text-xs font-medium text-white">
              {i + 1}
            </span>{m.label}
          </span>
          <strong className="min-w-0 font-semibold">{m.text}</strong>
        </li>)}
      </ol>
    </div>
    {kind === "waterfall" && <p className="hint mt-4">Each step shows the change in the best qualified cost as one more strategy
      becomes available. A decrease saves money. An increase costs more. The selected plan can use different strategies.
      Only the last discount assumes a commitment.</p>}
  </figure>;
}

function Overview({ data, partial }: { data: Dashboard; partial: boolean }) {
  const comparison = [data.baseline, data.optimized, data.final].map((end, i) => ({
    end, label: ["Current baseline", "Qualified plan", "With commitment"][i], text: usd(end), fill: colors[i],
  }));
  const waterfall = [comparison[0], ...data.steps.map(({ label, before, after, change }) => ({
    label, start: before, end: after, fill: change.loss ? "#b45309" : "#087767",
    text: (change.loss ? "+" : change.amount === "0" ? "" : "−") + usd(change.amount),
  })), comparison[2]];
  const mix = data.components?.map(({ label, amount }, index) => ({
    label, end: amount, text: usd(amount), fill: colors[index],
  }));
  return <>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="rounded-2xl bg-violet-800 p-5 text-white sm:col-span-2">
        <h3 className="text-sm font-medium">Estimated monthly savings with commitment{partial && " · Partial"}</h3>
        <div className="my-2 flex flex-wrap items-center gap-3">
          <strong className="min-w-0 text-3xl tracking-tight sm:text-4xl">{usd(data.saved.amount)}</strong>
          <span className="rounded-lg bg-white/15 px-3 py-1 font-semibold">
            {data.saved.percent ? rate(data.saved) + " saved" : "Percentage undefined"}
          </span>
        </div>
        <p className="text-sm text-violet-100">{usd(data.annual)} annualized savings · 12 months at unchanged usage and rates</p>
      </div>
      {[
        ["Current baseline", usd(data.baseline), usd(data.annualBaseline) + " annualized"],
        ["Qualified optimized cost", usd(data.optimized), usd(data.qualified.amount) + " saved before commitment"],
        ["Additional savings", usd(data.extra.amount), "Hypothetical Meterline discount"],
        ["Final monthly cost", usd(data.final), "With hypothetical commitment"],
      ].map(([title, value, note]) => <div key={title} className="card">
        <h3 className="text-sm font-medium text-slate-600">{title}</h3>
        <p className="my-1 text-2xl font-semibold tracking-tight">{value}</p>
        <p className="hint">{note}</p>
      </div>)}
    </div>
    <p className="hint">Qualified plan annualized at unchanged usage and rates · {usd(data.annualOptimized)}.
      Meterline assumes 20% off remaining monthly cost. This hypothetical discount is not guaranteed.</p>
    <div className="grid gap-4 md:grid-cols-2">
      <Figure title="Monthly cost comparison" kind="comparison" marks={comparison} partial={partial} />
      {mix ? <Figure title="Qualified cost before commitment" kind="mix" marks={mix} partial={partial} />
        : <p className="card">Expenditure components unavailable.</p>}
      <Figure title="Savings waterfall" kind="waterfall" marks={waterfall} partial={partial} />
    </div>
    <p className="hint">The waterfall compares model changes and routing first because they determine which
      cache and batch rates apply. Each step shows only the change from the previous plan. The hypothetical
      20% discount applies once to the remaining cost.</p>

  </>;
}

export function ResultsDashboard({ result, context }: { result: Estimate; context: LeadContext }) {
  useLayoutEffect(() => { document.getElementById("dashboard")?.focus(); }, []);
  const [period, setPeriod] = useState<Period>("offPeak");
  const ranged = variable(result);
  const selected = ranged ? period : "offPeak";
  const data = dashboard(result, selected);
  const partial = !!result.subtotal;
  return <section aria-labelledby="dashboard" className="mt-8 min-w-0 space-y-4 wrap-anywhere tabular-nums">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="dashboard" tabIndex={-1} className="scroll-mt-6 text-2xl font-semibold tracking-tight">
          {partial ? "Partial monthly subtotal" : data ? "Monthly cost estimate" : "Monthly costs unavailable"}
        </h2>
        <p className="hint mt-1">USD · {result.report.evaluationDate} · Savings are estimates. Conditional trials are excluded.</p>
      </div>
      {ranged && data && <div role="group" aria-label="Pricing scenario" className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
        {scenarios.map(p => <button type="button" key={p} aria-pressed={selected === p} onClick={() => setPeriod(p)}
          className="cursor-pointer rounded-md px-3 py-2 text-sm font-semibold aria-pressed:bg-violet-700 aria-pressed:text-white">
          {periodLabel[p]}
        </button>)}
      </div>}
    </div>
    {partial && <p className="warning">Only {result.subtotal?.priced} of {result.results.length} workloads are included.
      All dashboard amounts are partial. Unpriced usage is excluded.</p>}
    {data && ranged && <p role="status" className="hint">{periodLabel[selected]} pricing across all figures.
      Switch scenarios to compare matched costs. Actual usage timing is unknown.</p>}
    {data ? <Overview data={data} partial={partial} /> :
      <p className="warning">No verified expenditure or savings total is available. Check the model restrictions below.</p>}
    {data && <ShareReport context={context} />}
    {data?.message === "meterline" && <LeadForm purpose="meterline" context={context} />}
    {(data?.message === "alerts" || data?.message === "efficient") &&
      <LeadForm purpose="price_alert" efficient={data.message === "efficient"} context={context} />}
    <Recommendations result={result} period={selected} />
    <h3 className="pt-3 text-lg font-semibold">Workloads before commitment</h3>
    {result.results.map((item, i) => {
      const row = result.report.rows[i];
      const current = item.status === "priced" ? item.baseline.costs[selected] : null;
      const cost = item.status === "priced" ? item.selected.costs[selected] : null;
      const change = current && cost ? savings(current, cost) : null;
      return <article key={row.id} className="card space-y-3">
        <h4 className="font-semibold">{row.name || "Workload " + (i + 1)}
          <span className="hint block">{row.provider} · {row.modelName} · {row.apiId}</span>
        </h4>
        {row.quote.kind === "range" && <p className="hint">Time-dependent rates · {periodLabel[selected]} scenario</p>}
        {item.status === "priced" && current && cost && change ? <>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[["Baseline", usd(current)], ["Qualified", usd(cost)], ["Savings", usd(change.amount)],
              ["Reduction", rate(change)]].map(([label, value]) => <div key={label}>
                <dt className="hint">{label}</dt><dd className="font-semibold">{value}</dd>
              </div>)}
          </dl>
          <p className="text-sm text-teal-800">{item.selected.strategies.length ?
            "Use " + item.selected.strategies.join(" + ") + " with " +
              [...new Set(item.selected.allocations.map(a => a.id))].join(", ") +
              " for the lowest worst-case monthly cost among plans that meet your quality requirement." :
            "Keep the current plan because no qualified alternative costs less in every pricing scenario."}
          </p>
          {item.trial && <p className="text-sm text-amber-900">Conditional trial available in plan details. Excluded from totals.</p>}
        </> : <p className="warning">Unavailable · {item.status === "unavailable" && item.message}</p>}
        <details className="text-sm">
          <summary className="cursor-pointer text-violet-800">Pricing sources</summary>
          {row.sources.map(s => <a className="mt-2 block underline" key={s.id} href={s.url} target="_blank"
            rel="noopener noreferrer">{s.id} · {s.url} (new tab)</a>)}
        </details>
      </article>;
    })}
  </section>;
}
