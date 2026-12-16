import type { ValidatedWorkload } from "@/contracts/workloadSchema";
import { checkDestination } from "../catalog/eligibility";
import { evidenceFor } from "../catalog/evidence";
import { models, type ModelId } from "../catalog/models";
import { decimal, type Task } from "../catalog/types";
import { compareUsd, multiply, savings, share } from "./money";
import { periods, priceGroup, sumCosts, usage, type Costs } from "./price";

export const easyDefaults: Record<Task, number> = {
  Chat: 40, "Classification / Extraction": 70, Summarization: 50,
  "Code Generation": 25, "RAG / Q&A": 35, "Agentic / Multi-step": 15,
};

export type Review = {
  task: Task;
  generalChat?: boolean;
  batchWindow?: boolean;
  easyPercent?: number;
};

export const stages = ["replacement", "routing", "caching", "batch"] as const;
type Stage = typeof stages[number];
type Group = Extract<ReturnType<typeof priceGroup>, { ok: true }>;
type Leg = {
  id: ModelId;
  segment: "whole" | "primary" | "easy";
  requests: bigint;
  batch: bigint;
};

function quality(row: ValidatedWorkload, id: ModelId, date: string, routing: boolean,
  review: Review | undefined, group: Group) {
  const evidence = evidenceFor(id, row.task);
  if (!routing && id === row.model)
    return { status: "unchanged", reason: "same-model", evidence } as const;
  // Evaluate the proposed evidence setting. Unconfirmed general-chat scope
  // can only enter trials. Never lift an ineligible grade into a trial.
  const decision = checkDestination({
    ...usage(row, id, date), baseline: row.model, task: row.task, quality: row.quality,
    effort: evidence.effort, scopeMatches: row.task === "Chat" && review?.generalChat === true,
  }, routing ? "routing" : "replacement");
  if (decision.status === "qualified" && (group.mode !== "standard" || group.cache))
    return { status: "conditional", reason: "confirm-scope-or-settings", evidence } as const;
  return { status: decision.status, reason: decision.reason, evidence };
}

export function cheaper(a: Costs, b: Costs) {
  return periods.every(p => compareUsd(a[p], b[p]) < 0);
}

export function buildPlans(row: ValidatedWorkload, date: string, options?: Review) {
  const review = options?.task === row.task ? options : undefined;
  const easy = review?.easyPercent;
  const reviewed = typeof easy === "number" && Number.isInteger(easy) && easy >= 0 && easy <= 100;
  const routing = reviewed ? { percent: easy, version: "architecture-10-v1",
    source: easy === easyDefaults[row.task] ? "reviewed-default" : "override" } : null;
  const count = BigInt(row.monthlyRequests);
  const zero = BigInt(0);
  const easyCount = routing ? share(count, decimal(String(routing.percent))) : zero;
  const batchCount = share(count, decimal(String(row.batchEligible)));
  const exclusions = new Map<string, { id: ModelId; code: string; message: string }>();
  function reject(id: ModelId, code: string, message: string) {
    exclusions.set(id + ":" + code, { id, code, message });
    return null;
  }

  const groups = new Map<string, ReturnType<typeof priceGroup>>();
  function group(id: ModelId, n: bigint, mode: Group["mode"], cache: boolean) {
    const key = [id, n, mode, cache].join(":");
    const prior = groups.get(key);
    if (prior) return prior;
    const g = priceGroup(row, id, date, n, mode, cache);
    groups.set(key, g);
    return g;
  }

  function evaluate(legs: Leg[], batch: boolean, cache: "none" | "standard" | "batch" | "both") {
    const allocations = [];
    const route = legs.length > 1;
    let conditional = false;
    for (const leg of legs) {
      const { id, segment, requests } = leg;
      const model = models[id];
      const delayed = batch ? leg.batch : zero;
      for (const mode of ["standard", "batch"] as const) {
        const size = mode === "batch" ? delayed : requests - delayed;
        if (!size) continue;
        const g = group(id, size, mode, cache === "both" || cache === mode);
        if (!g.ok) return reject(id, g.code, g.message);
        const assessment = quality(row, id, date, route, review, g);
        if (assessment.status === "ineligible")
          return reject(id, assessment.reason, "No qualifying evidence for this task and quality floor.");
        conditional ||= assessment.status === "conditional" || !!g.cache ||
          (mode === "batch" && review?.batchWindow !== true);
        allocations.push({ ...g, segment, id, provider: model.provider, revision: model.revision, assessment });
      }
    }
    if (route) {
      // Compare actual average costs by cross multiplication. Batch
      // remainders and cold writes can reverse the standard-price order.
      const easyCosts = sumCosts(allocations.filter(a => a.segment === "easy").map(a => a.costs));
      const primaryCosts = sumCosts(allocations.filter(a => a.segment === "primary").map(a => a.costs));
      const lower = periods.every(p => compareUsd(
        multiply(easyCosts[p], decimal(String(legs[0].requests))),
        multiply(primaryCosts[p], decimal(String(legs[1].requests))),
      ) < 0);
      if (!lower) return reject(legs[1].id, "routing-cost", "Easy requests must stay cheaper after processing.");
    }
    const strategies: Stage[] = [];
    if (legs[0].id !== row.model) strategies.push("replacement");
    if (route) strategies.push("routing");
    const cached = allocations.some(a => a.cache);
    if (cached) strategies.push("caching");
    if (batch) strategies.push("batch");
    const assumptions = [
      ...(allocations.some(a => a.assessment.status === "conditional") ?
        ["Confirm the cited task scope and settings. Test against your current model at the selected quality floor."] : []),
      ...(legs.some(l => l.id !== row.model) ? [
        "Equal average token counts across models. Verify tokenization, reasoning volume and cited effort settings.",
      ] : []),
      ...(route ? ["Reviewed easy share, equal averages and proportional batch eligibility. Verify separation accuracy, latency and router overhead before use."] : []),
      ...(cached ? ["Trial only. Each pair shares one exact prefix within the listed lifetime. First request misses, second hits. Odd requests miss. Storage included. Verify eviction and refresh frequency."] : []),
      ...(batch ? ["Asynchronous 24-hour window, one request per file up to 10 MB. Verify quotas and completion times."] : []),
    ];
    const key = allocations.map(a => [a.segment, a.id, a.mode, !!a.cache].join(":")).join("|");
    return { key, workload: row.id, original: row.model, provider: row.provider, task: row.task,
      review: { generalChat: row.task === "Chat" && review?.generalChat === true,
        batchWindow: review?.batchWindow === true },
      floor: row.quality, allocations, strategies, routing: route ? routing : null, assumptions,
      status: conditional ? "conditional" as const : "qualified" as const,
      costs: sumCosts(allocations.map(a => a.costs)) };
  }

  const whole = (id: ModelId): Leg => ({ id, segment: "whole", requests: count, batch: batchCount });
  const original = evaluate([whole(row.model)], false, "none");
  if (!original) return null;
  type Candidate = NonNullable<ReturnType<typeof evaluate>>;
  const candidates = new Map<string, Candidate>();
  function variants(legs: Leg[], standard: Candidate) {
    function keep(plan: Candidate | null) {
      if (plan) candidates.set(plan.key, plan);
    }
    keep(standard);
    if (row.repeatedPrefix) keep(evaluate(legs, false, "standard"));
    if (!batchCount) return;
    const delayed = evaluate(legs, true, "none");
    keep(delayed);
    if (!delayed) return;
    if (row.repeatedPrefix) {
      if (batchCount < count) {
        keep(evaluate(legs, true, "standard"));
        keep(evaluate(legs, true, "both"));
      }
      keep(evaluate(legs, true, "batch"));
    }
  }

  const singles: Candidate[] = [];
  for (const model of Object.values(models)) {
    const legs = [whole(model.id)];
    const standard = evaluate(legs, false, "none");
    if (!standard) continue;
    singles.push(standard);
    variants(legs, standard);
  }
  if (row.batchEligible && !batchCount)
    reject(row.model, "batch-rounded-down", "Fewer than one whole request qualifies for batch.");
  if (routing && routing.percent > 0 && !easyCount) {
    reject(row.model, "no-split", "The reviewed share rounds down to zero easy requests.");
  } else if (easyCount > zero && easyCount < count) {
    // Bound search to the cheapest standard easy destination per evidence
    // class for each primary. Primary receives the batch rounding remainder.
    const ordered = singles.slice().sort((a, b) => compareUsd(a.costs.peak, b.costs.peak) ||
      compareUsd(a.costs.offPeak, b.costs.offPeak) || (a.key === b.key ? 0 : a.key < b.key ? -1 : 1));
    const easyBatch = easyCount * batchCount / count;
    for (const primary of singles) {
      const seen = new Set<string>();
      for (const target of ordered) {
        const id = target.allocations[0].id;
        if (id === row.model || seen.has(target.status) || !cheaper(target.costs, primary.costs)) continue;
        const legs: Leg[] = [
          { id: primary.allocations[0].id, segment: "primary", requests: count - easyCount, batch: batchCount - easyBatch },
          { id, segment: "easy", requests: easyCount, batch: easyBatch },
        ];
        const standard = evaluate(legs, false, "none");
        if (!standard) continue;
        seen.add(target.status);
        variants(legs, standard);
      }
    }
    if (![...candidates.values()].some(p => p.routing))
      reject(row.model, "routing-unavailable", "No cheaper easy leg and primary with sufficient task evidence.");
  }

  const plans = [...candidates.values()].map(plan => ({ ...plan, savings: {
    offPeak: savings(original.costs.offPeak, plan.costs.offPeak),
    peak: savings(original.costs.peak, plan.costs.peak),
  } }));
  return { plans, routing, exclusions: [...exclusions.values()] };
}

export type Plan = NonNullable<ReturnType<typeof buildPlans>>["plans"][number];
