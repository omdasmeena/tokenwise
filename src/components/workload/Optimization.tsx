import { useState } from "react";
import type { WorkloadDraft } from "@/contracts/workload";
import { evidenceFor } from "@/domain/catalog/evidence";
import { models } from "@/domain/catalog/models";
import type { Estimate } from "@/domain/cost/estimate";
import { easyDefaults, type Plan, type Review } from "@/domain/cost/plans";
import { headlineUsd, savings } from "@/domain/cost/money";
import { bounds, type Recommendation } from "@/domain/cost/rank";
import { periods, type Costs } from "@/domain/cost/price";

export function readReviews(form: HTMLFormElement, rows: WorkloadDraft[]) {
  const data = new FormData(form);
  const reviews: Record<string, Review> = {};
  for (const { id, task } of rows) {
    const value = data.get(id + "-easy");
    reviews[id] = {
      task, generalChat: data.has(id + "-chat"), batchWindow: data.has(id + "-delay"),
      easyPercent: data.has(id + "-route") && typeof value === "string" && value !== "" ?
        Number(value) : undefined,
    };
  }
  return reviews;
}

const chatSettings = Object.values(models).flatMap(model => {
  const evidence = evidenceFor(model.id, "Chat");
  return evidence.status === "qualified" && evidence.effort ?
    [model.name + " (" + evidence.effort + ")"] : [];
}).join(", ");

export function Assumptions({ row, number, invalidate }: {
  row: WorkloadDraft; number: number; invalidate: () => void;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [easy, setEasy] = useState(String(easyDefaults[row.task]));
  const valid = /^\d{1,3}$/.test(easy) && Number(easy) <= 100;
  const id = row.id;
  const suffix = <span className="sr-only"> for workload {number}</span>;
  return <details onChange={invalidate} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <summary className="cursor-pointer font-medium text-violet-800">
      <span id={id + "-assumption-row"}>Workload {number}</span> · Review optimization assumptions
    </summary>
    <div className="mt-3 grid gap-3">
      <p className="hint">Optional for this calculation. Reloading or changing workload settings clears these reviews.</p>
      {row.task === "Chat" && <label>
        <input type="checkbox" aria-describedby={id + "-assumption-row"} name={id + "-chat"} /> This is general text chat without tools. I can match the benchmark settings and have counted billable reasoning tokens.
        <span className="hint block">Reviewed effort settings · {chatSettings}. Grades apply to the cited snapshot. Verify the deployed revision.</span>
      </label>}
      {Number(row.batchEligible) > 0 && <label>
        <input type="checkbox" aria-describedby={id + "-assumption-row"} name={id + "-delay"} /> Eligible jobs can wait 24 hours and fit one request per file up to 10 MB. I’ve checked account limits.
      </label>}
      <label>Assumed easy requests (%){suffix}
        <input name={id + "-easy"} value={easy} inputMode="numeric" aria-invalid={!valid}
          aria-describedby={!valid ? id + "-easy-error" : undefined}
          className="ml-2 w-20 rounded border border-slate-500 p-2"
          onChange={e => { setEasy(e.target.value); setReviewed(false); }} />
      </label>
      {!valid && <p id={id + "-easy-error"} role="alert">Use a whole percentage from 0 to 100. Routing is off.</p>}
      <label><input type="checkbox" aria-describedby={id + "-assumption-row"} name={id + "-route"} checked={reviewed} disabled={!valid}
        onChange={e => setReviewed(e.target.checked)} /> I reviewed the split and can separate these requests safely.</label>
      <p className="hint">The {row.task} default is {easyDefaults[row.task]}%. Zero disables routing. At 100% we compare whole models.
        The split is assumed. No requests are classified here.</p>
    </div>
  </details>;
}

function amount(cost: Costs) {
  return headlineUsd(...bounds(cost)).text;
}

function Comparison({ baseline, optimized }: { baseline: Costs; optimized: Costs }) {
  return <div className="mt-2 grid gap-1 text-sm">
    <p>Baseline {amount(baseline)} · Optimized {amount(optimized)}</p>
    {periods.map(period => {
      const same = baseline.offPeak === baseline.peak && optimized.offPeak === optimized.peak;
      if (same && period === "peak") return null;
      const saving = savings(baseline[period], optimized[period]);
      return <p key={period} className="font-semibold text-teal-800">
        {same ? "" : period === "peak" ? "All peak · " : "All off-peak · "}
        Estimated monthly savings {headlineUsd(saving.amount, saving.amount).text}
        {saving.percent && " (" + saving.percent.display + "%)"}
      </p>;
    })}
  </div>;
}

// Reference IDs and destinations from MODEL_TIERS.md, revision 2.
const evidenceLinks: Record<string, string> = {
  "G1": "https://developers.openai.com/api/docs/guides/model-selection",
  "G2": "https://platform.claude.com/docs/en/models/haiku-5-5/overview",
  "B14": "https://huggingface.co/Qwen/Qwen3.5-9B",
  "B15": "https://huggingface.co/zai-org/GLM-5.3",
  "B16": "https://huggingface.co/moonshotai/Kimi-K3.1-Pro",
  "B12": "https://arena.ai/leaderboard/chat/text?styleControl=off",
  "B4": "https://openai.com/index/introducing-gpt-6-3-astra/",
  "B5": "https://artificialanalysis.ai/evaluations/terminalbench-4-1",
  "B3": "https://www.tbench.ai/leaderboard/terminal-bench/2.0",
  "B1": "https://openai.com/open-models/",
  "B2": "https://www.anthropic.com/claude-sonnet-5-5",
  "B6": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813",
  "B7": "https://huggingface.co/mistralai/Mistral-Large-4-1T-A52B",
  "B8": "https://huggingface.co/Qwen/Qwen3.8-27B",
  "B9": "https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214",
  "B10": "https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512",
  "B11": "https://huggingface.co/mistralai/Mistral-Small-4-119B-2603",
  "B13": "https://www.anthropic.com/claude-haiku-5-5"
};

function Evidence({ assessment }: { assessment: Plan["allocations"][number]["assessment"] }) {
  if (assessment.status === "unchanged") return null;
  const { evidence } = assessment;
  return <>
    <p>Task fit · {assessment.status} · {evidence.scope} · {evidence.references.map(ref => evidenceLinks[ref]
      ? <a className="mr-2 underline" key={ref} href={evidenceLinks[ref]} target="_blank" rel="noopener noreferrer">
        {ref}<span className="sr-only"> (new tab)</span></a> : ref)}</p>
    <p>{evidence.grade ? "Benchmark grade " + evidence.grade : "Grade unverified"} ·
      {" "}{evidence.confidence ?? "Unverified"} confidence · {evidence.setting ? "Setting " + evidence.setting : "Setting unverified"}</p>
    <p className="hint">{evidence.limitation}</p>
  </>;
}

export function PlanDetails({ plan }: { plan: Recommendation }) {
  return <>
    <p className="mt-2 font-medium">{plan.strategies.join(" + ") || "Keep current pricing"}</p>
    {plan.routing && <p>Assumed easy share {plan.routing.percent}% · {plan.routing.source}</p>}
    {plan.allocations.map(a => <div key={a.segment + a.mode} className="my-2 border-l-2 border-violet-300 pl-3">
      <p>{a.provider} · {a.id} ({a.revision ?? "revision unverified"}) · {a.segment} · {a.mode} · {a.requests} requests</p>
      <Evidence assessment={a.assessment} />
      {a.mode === "batch" && <p>Batch constraints {plan.review.batchWindow ? "confirmed" : "require confirmation"}.</p>}
      {a.cache && <p>{a.cache.prefix} prefix tokens · {a.cache.hits} assumed hits · {a.cache.lifetime}</p>}
      <p className="hint">Ordinary input {a.ordinary} · Reads {a.reads} · Writes {a.writes} · Output {a.output}</p>
      <p className="hint">Pricing register {a.sources.map(s =>
        <a key={s.ref} className="mr-2 underline" href={s.url} target="_blank" rel="noopener noreferrer">
          {s.ref}<span className="sr-only"> (new tab)</span></a>)}</p>
    </div>)}
    {plan.assumptions.map(note => <p className="hint mt-1" key={note}>{note}</p>)}
  </>;
}

function Commitment({ summary, partial }: {
  summary: NonNullable<Estimate["total"]>; partial: boolean;
}) {
  const { baseline, optimized, commitment } = summary;
  const ranged = baseline.offPeak !== baseline.peak || optimized.offPeak !== optimized.peak;
  return <div className="mt-4 border-t border-teal-200 pt-4">
    <h3 className="font-semibold">Hypothetical Meterline commitment{partial && " · Priced subtotal only"}</h3>
    <p className="mt-1 text-sm">Assumes 20% off remaining qualified and unchanged spend, including eligible batch pricing.
      This fictional scenario does not enroll you or confirm that discounts can be combined.</p>
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      {periods.map(period => {
        if (!ranged && period === "peak") return null;
        const total = commitment.totalSavings[period];
        return <div key={period} className="min-w-0 rounded-lg bg-white p-3 text-sm">
          {ranged && <h4 className="mb-2 font-semibold">{period === "peak" ? "All peak" : "All off-peak"}</h4>}
          <dl className="space-y-2">
            {([
              ["Original monthly baseline", baseline[period]],
              ["Before commitment", optimized[period]],
              ["Additional 20% savings", commitment.additional[period].amount],
              ["With commitment", commitment.final[period]],
              ["Total monthly savings", total.amount],
            ] as const).map(([label, value]) =>
              <div key={label} className="flex flex-wrap justify-between gap-x-3">
                <dt>{label}</dt>
                <dd className="min-w-0 font-semibold">{value.split(".")[1]?.length > 2 ?
                  "$" + value : headlineUsd(value, value).text}</dd>
              </div>)}
            {total.percent && <div className="flex flex-wrap justify-between gap-x-3">
              <dt>Total savings rate</dt><dd className="font-semibold">{total.percent.display}%</dd>
            </div>}
          </dl>
        </div>;
      })}
    </div>
  </div>;
}

export function OptimizationResults({ result }: { result: Estimate }) {
  const summary = result.total ?? result.subtotal;
  return <section aria-labelledby="optimization" className="mt-6 space-y-4 wrap-anywhere rounded-2xl border border-slate-200 bg-white p-5 tabular-nums">
    <h2 id="optimization" className="text-lg font-semibold">Optimization estimates</h2>
    <p className="hint">Monthly USD estimates. Invoice reductions are not guaranteed. Trials are excluded from qualified totals.</p>
    {summary ? <div className="rounded-xl bg-teal-50 p-4">
      <h3 className="font-semibold">{result.total ? "Qualified plans and unchanged workloads" :
        "Partial subtotal · " + summary.priced + " priced workloads only"}</h3>
      <p className="mt-2 text-sm font-medium">Without commitment</p>
      <Comparison baseline={summary.baseline} optimized={summary.optimized} />
      <Commitment summary={summary} partial={!!result.subtotal} />
    </div> : <p>No priced workloads. Savings unavailable.</p>}
    {result.results.map((item, i) => <div key={item.id} className="border-t border-slate-200 pt-4 text-sm">
      <h3 className="font-semibold">Workload {i + 1}</h3>
      {item.status === "unavailable" ? <p>{item.message}</p> : <>
        <p>{item.selected.floor} · {item.selected.strategies.length ? "Qualified estimate" : "No qualified improvement"}</p>
        {item.routing && <p className="hint">Reviewed easy share {item.routing.percent}% · {item.routing.source}
          {item.exclusions.some(e => e.code === "routing-dominated") && " · A single model is at least as competitive."}</p>}
        <p className="mt-2 font-semibold">Selected plan</p>
        <PlanDetails plan={item.selected} />
        <Comparison baseline={item.baseline.costs} optimized={item.selected.costs} />
        {item.trial && <details className="mt-3 rounded-lg bg-amber-50 p-3">
          <summary className="cursor-pointer font-medium">Conditional trial · Potential savings if your evaluation passes</summary>
          <p className="mt-2">Verify task quality, model settings, reuse and processing constraints before switching.</p>
          <PlanDetails plan={item.trial} />
          <Comparison baseline={item.baseline.costs} optimized={item.trial.costs} />
        </details>}
        {item.standalone.length > 0 && <details className="mt-3">
          <summary className="cursor-pointer text-violet-800">Compare individual strategies</summary>
          <p className="hint">Each comparison starts from the original baseline. Do not add these savings together.</p>
          {item.standalone.map(option => <details key={option.key} className="my-2 rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer font-medium">
              {option.stage} · {option.status === "conditional" ? "Conditional trial" : "Qualified"}
              {option.comparisonOnly && " · Comparison only, a single model is competitive"}
            </summary>
            {option.destinations.map(a => <div key={a.segment + a.mode} className="mt-2">
              <p>{a.provider} · {a.id} ({a.revision ?? "revision unverified"}) · {a.segment} · {a.mode} · {a.requests} requests</p>
              <Evidence assessment={a.assessment} />
              {a.cache && <p>{a.cache.prefix} prefix tokens · {a.cache.hits} assumed hits · {a.cache.lifetime}</p>}
              <p className="hint">Pricing register {a.references.join(", ")}</p>
            </div>)}
            {option.assumptions.map(note => <p className="hint" key={note}>{note}</p>)}
            <Comparison baseline={item.baseline.costs} optimized={option.costs} />
          </details>)}
        </details>}
        <details className="mt-3">
          <summary className="cursor-pointer text-violet-800">Marginal savings opportunities and exclusions</summary>
          <p className="hint">Each step measures the change in the best qualified cost as another strategy becomes available.
            The winner can change, so a step may earn credit even if the selected plan omits it.
            The first four steps reconcile to the selected plan. The last step adds hypothetical savings only. Exact USD, off-peak / peak.</p>
          {item.waterfall.map(step => <p key={step.stage}>{step.stage === "commitment" ? "Hypothetical commitment" : step.stage} · {step.savings.offPeak.usd} / {step.savings.peak.usd}</p>)}
          <ul className="mt-2 space-y-1">{item.exclusions.map(e =>
            <li key={e.id + e.code}>{e.id} · {e.code} · {e.message}</li>)}</ul>
        </details>
      </>}
    </div>)}
  </section>;
}
