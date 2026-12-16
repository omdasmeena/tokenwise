import type { ValidatedWorkload } from "@/contracts/workloadSchema";
import { checkPricing, hasRate, type Usage } from "../catalog/eligibility";
import { models, type ModelId } from "../catalog/models";
import { cachePolicies, prices, sources } from "../catalog/prices";
import { decimal, type Decimal, type Lifetime } from "../catalog/types";
import { supportedUnits } from "./baseline";
import { addUsd, share, tokenCost } from "./money";

// Both current time-dependent models share the same DeepSeek calendar.
// Fixed tariffs repeat across both columns. Never pair unrelated endpoints.
export type Costs = { offPeak: Decimal; peak: Decimal };
export const periods = ["offPeak", "peak"] as const;

export function sumCosts(items: readonly Costs[]): Costs {
  const sum = (key: keyof Costs) => items.reduce<Decimal>((n, c) => addUsd(n, c[key]), "0");
  return { offPeak: sum("offPeak"), peak: sum("peak") };
}

export function usage(row: ValidatedWorkload, id: ModelId, evaluationDate: string): Usage {
  return { id, evaluationDate, region: "default", mode: "standard",
    input: row.inputTokens, output: row.outputTokens, allowAlternative: row.allowAlternative };
}

function blocked(code: string, message: string) {
  return { ok: false, code, message } as const;
}

// One homogeneous destination and processing mode. Cache scenario pairs
// requests within the selected lifetime. An odd last request is a miss.
export function priceGroup(row: ValidatedWorkload, id: ModelId, date: string,
  count: bigint, mode: "batch" | "standard", cache: boolean) {
  const model = models[id];
  const policy = cachePolicies[model.provider];
  const prefix = share(BigInt(row.inputTokens), decimal(String(row.repeatedPrefix)));
  const zero = BigInt(0);
  const hits = cache ? count / BigInt(2) : zero;
  const misses = cache ? count - hits : zero;
  const explicit = policy.write === "explicit";
  const lifetime: Lifetime | undefined = model.provider === "OpenAI" ? "30m" :
    model.provider === "Anthropic" ? "5m" : undefined;
  const u: Usage = {
    ...usage(row, id, date), mode,
    // Conservative file scenario, never infer payload bytes from token counts.
    batch: mode === "batch" ? { requests: 1, bytes: 10000000, acceptsDelay: true, windowHours: 24 } : undefined,
  };
  const base = checkPricing(u);
  if (!base.ok) return blocked(base.reason, mode === "batch" ?
    "Check batch availability, file limits and verified rates." : "Check model limits and active standard rates.");
  if (!supportedUnits(prices[id])) return blocked("unsupported-units", "Use USD per million tokens.");
  if (cache) {
    if (model.cache !== "supported" || policy.minimum === null || policy.storage !== "included" ||
        !(policy.write === "ordinary-input" || (explicit && lifetime)))
      return blocked("cache-unverified", "Confirm cache support, minimum, writes and storage charges.");
    if (prefix < BigInt(policy.minimum))
      return blocked("short-prefix", "At least " + policy.minimum + " matching prefix tokens are required.");
    if (!hits) return blocked("no-reuse", "This group needs at least two requests for reuse.");
    // Prefix is bounded by the validated per-request input size.
    const common = { prefix: Number(prefix), lifetime, reuseConfirmed: true };
    const read = checkPricing({ ...u, cache: { ...common, readTokens: Number(prefix), writeTokens: 0 } });
    if (!read.ok) return blocked(read.reason, "Cache reads require a verified compatible tariff and lifetime.");
    if (explicit) {
      const write = checkPricing({ ...u, cache: { ...common, readTokens: 0, writeTokens: Number(prefix) } });
      if (!write.ok) return blocked(write.reason, "No verified write price for this mode and lifetime.");
    }
  }

  const reads = prefix * hits;
  const writes = explicit ? prefix * misses : zero;
  const ordinary = count * BigInt(row.inputTokens) - reads - writes;
  const output = count * BigInt(row.outputTokens);
  const scenarios = [];
  for (const band of base.bands) {
    const write = lifetime && band.writes[lifetime];
    if (band.mode !== mode || !hasRate(band.input) || !hasRate(band.output) ||
        ![band, band.input, band.output].every(supportedUnits) ||
        (reads && (!hasRate(band.hit) || !supportedUnits(band.hit))) ||
        (writes && (!hasRate(write) || !supportedUnits(write))))
      return blocked("missing-tariff", "Check all required USD tariffs for this processing mode.");
    const ordinaryUsd = tokenCost(ordinary, band.input.usd);
    const outputUsd = tokenCost(output, band.output.usd);
    const readUsd = reads && hasRate(band.hit) ? tokenCost(reads, band.hit.usd) : "0";
    const writeUsd = writes && hasRate(write) ? tokenCost(writes, write.usd) : "0";
    scenarios.push({ band, ordinaryUsd, readUsd, writeUsd, outputUsd,
      total: addUsd(addUsd(ordinaryUsd, outputUsd), addUsd(readUsd, writeUsd)) });
  }
  const all = scenarios.find(s => s.band.period === "all");
  const low = scenarios.find(s => s.band.period === "off-peak");
  const high = scenarios.find(s => s.band.period === "peak");
  const costs = !base.range && scenarios.length === 1 && all ?
    { offPeak: all.total, peak: all.total } :
    base.range && scenarios.length === 2 && low && high && model.provider === "DeepSeek" ?
      { offPeak: low.total, peak: high.total } : null;
  if (!costs) return blocked("period-mismatch", "No complete matched pricing schedule.");

  return { ok: true, costs, scenarios, mode, requests: String(count), ordinary: String(ordinary),
    reads: String(reads), writes: String(writes), output: String(output), batchFile: u.batch ?? null,
    cache: cache ? { prefix: String(prefix), hits: String(hits), misses: String(misses),
      lifetime: lifetime ?? policy.retention, storage: policy.storage, write: policy.write } : null,
    sources: prices[id].sources.map(ref => ({ ref, url: sources[ref] })) } as const;
}
