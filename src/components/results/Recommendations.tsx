import type { Estimate } from "@/domain/cost/estimate";
import type { Recommendation } from "@/domain/cost/rank";
import { models } from "@/domain/catalog/models";
import { rate, usd, type Period } from "@/lib/dashboard";
import { PlanDetails } from "../workload/Optimization";

const actions = {
  replacement: {
    name: "Model replacement",
    guidance: "Replay representative prompts against both models. Check API compatibility, token counts, latency and quality before migrating.",
  },
  routing: {
    name: "Intelligent routing",
    guidance: "Validate the easy-request classifier on held-out traffic. Misrouting hard requests can reduce quality. Monitor router latency and failures.",
  },
  caching: {
    name: "Prompt caching",
    guidance: "Measure identical prefix lengths and hit rates within the retention window. Check write charges, storage coverage and eviction before relying on reuse.",
  },
  batch: {
    name: "Batch processing",
    guidance: "Queue only delay-tolerant jobs. Verify completion windows, asynchronous delivery, file sizes and provider quotas.",
  },
};

function trialReasons(plan: Recommendation) {
  const reasons = [];
  if (plan.allocations.some(a => a.assessment.status === "conditional"))
    reasons.push("The task evidence, scope or execution settings need validation against your quality floor.");
  if (plan.strategies.includes("caching")) reasons.push("Actual prefix reuse is unverified.");
  if (plan.strategies.includes("batch") && !plan.review.batchWindow)
    reasons.push("Batch delay and file constraints need confirmation.");
  return reasons.join(" ");
}

function Option({ plan, period, selected, rank }: {
  plan: Recommendation; period: Period; selected: boolean; rank?: number;
}) {
  const trial = plan.status === "conditional";
  const change = plan.savings[period];
  const targets = [...new Map(plan.allocations.map(a => [a.segment, a])).values()];
  const effort = plan.routing || plan.strategies.length > 1 ? "High" : "Moderate";
  return <div className={"min-w-0 rounded-xl border p-4 " + (trial ? "border-amber-200 bg-amber-50" :
    selected ? "border-teal-300 bg-teal-50" : "border-slate-200 bg-slate-50")}>
    <p className="text-xs font-semibold tracking-wide">
      {rank && "#" + rank + " · "}{trial ? "Conditional trial" : selected ? "Qualified · Selected" : "Qualified alternative"}
    </p>
    <h4 className="mt-2 font-semibold">
      {plan.strategies.map(s => actions[s].name).join(" + ")}
    </h4>
    {targets.map(a => <p key={a.segment} className="mt-1 text-sm">
      {a.segment === "easy" ? "Route easy requests to " : a.segment === "primary" ? "Use for primary traffic · " :
        plan.strategies.includes("replacement") ? "Switch to " : "Keep "}
      {a.provider} · {models[a.id].name}
      <span className="hint block">{a.assessment.status === "unchanged" ? "Current model" :
        a.assessment.evidence.grade ? "Quality tier: " + a.assessment.evidence.grade : "Quality tier unverified"}</span>
    </p>)}
    <p className="mt-3 text-sm">{trial ? "Potential savings if evaluation passes" : "Estimated monthly savings"}</p>
    <p className="text-xl font-semibold tracking-tight">{usd(change.amount)}
      {change.percent && <span className="ml-2 text-sm">{rate(change)}</span>}</p>
    <p className="hint">{usd(plan.costs[period])} per month before commitment</p>
    {trial && <p className="mt-2 text-sm text-amber-950">{trialReasons(plan)} Excluded from qualified totals.</p>}
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-violet-900">Steps, effort and evidence</summary>
      <p className="mt-3 font-medium">{effort} effort (qualitative estimate)</p>
      {plan.strategies.map(s => <p key={s} className="mt-2">{actions[s].guidance}</p>)}
      {plan.allocations.every(a => a.assessment.status === "unchanged") ?
        <p className="mt-2">The model stays the same. Verify output parity in the proposed processing mode.</p> :
        <p className="mt-2">{trial ? "Set acceptance criteria and compare held-out examples against your current model." :
          "The reviewed task scope and settings meet the required benchmark floor."} Benchmarks cannot guarantee production quality.</p>}
      <PlanDetails plan={plan} />
    </details>
  </div>;
}

export function Recommendations({ result, period }: { result: Estimate; period: Period }) {
  const summary = result.total ?? result.subtotal;
  if (!summary) return <p className="hint">Recommendations need at least one verified baseline.</p>;
  const extra = summary.commitment.additional[period];
  return <section aria-labelledby="recommendations" className="space-y-3 pt-3">
    <h3 id="recommendations" className="text-xl font-semibold">Optimization recommendations</h3>
    <p className="text-sm text-slate-700">{result.subtotal && "Priced workloads only. "}
      Compare up to three qualified model alternatives per workload, ranked by lowest worst-case monthly cost.
      Each plan starts from the same baseline. Choose one per workload. Do not add these savings or the waterfall steps together.</p>
    {result.results.map((item, index) => {
      if (item.status !== "priced") return null;
      const row = result.report.rows[index];
      const { selected, recommendations, trial } = item;
      const processing = selected.strategies.length > 0 && selected.allocations.every(a => a.id === row.model);
      return <details key={row.id} className="card" open={item.id === result.results.find(r => r.status === "priced")?.id}>
        <summary className="cursor-pointer font-semibold">
          {row.name || "Workload " + (index + 1)} · {row.modelName}
          <span className="hint ml-2">{recommendations.length} qualified model {recommendations.length === 1 ? "alternative" : "alternatives"}</span>
        </summary>
        <p className="my-3 text-sm">{selected.task} · Required quality · {selected.floor} · Baseline {usd(item.baseline.costs[period])}/month</p>
        {processing && <Option plan={selected} period={period} selected />}
        {!selected.strategies.length && <p className="text-sm">No qualified improvement. Keep your current plan.</p>}
        {!!recommendations.length && <ol className="mt-3 grid items-start gap-3 lg:grid-cols-3">
          {recommendations.map((plan, i) => <li key={plan.key} className="min-w-0">
            <Option rank={i + 1} plan={plan} period={period} selected={plan.key === selected.key} />
          </li>)}
        </ol>}
        {recommendations.length < 3 && <p className="hint mt-3">No other model plan passes the quality and pricing checks
          while reducing cost in every pricing period.</p>}
        {trial && <div className="mt-3"><Option plan={trial} period={period} selected={false} /></div>}
      </details>;
    })}
    {extra.amount !== "0" && <details className="card text-sm">
      <summary className="cursor-pointer font-semibold">Separate scenario · Hypothetical Meterline commitment · {usd(extra.amount)} additional monthly savings</summary>
      <p className="mt-2">The dashboard already includes this {rate(extra)} discount once in the commitment scenario,
        applied to {usd(summary.optimized[period])} of residual spend across {summary.priced} priced workloads.
        No model changes are required for the discount.</p>
      <p className="mt-2">Commercial review required. Verify eligibility, minimum usage, stacking and exit terms.
        Unused capacity could offset savings. No commercial offer has been verified.</p>
    </details>}
  </section>;
}
