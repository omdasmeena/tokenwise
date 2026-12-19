import { evidenceFor, isTask } from "./evidence";
import { isModelId, models, type ModelId } from "./models";
import { cachePolicies, hasRate, prices, snapshot } from "./prices";
import type { Band, Evidence, Grade, Lifetime, Mode, Period, Quality, Status, Task } from "./types";
export { hasRate };

export type Usage = Readonly<{
  id: ModelId;
  input: number;
  output: number;
  mode: Mode;
  region: "default" | "regional";
  // Omission explicitly selects the research snapshot, never today's clock.
  evaluationDate?: string;
  allowAlternative?: boolean;
  longDecode?: boolean;
  // Representative traffic window, independent of the tariff date.
  time?: { utcMilliseconds: number; chinesePublicHoliday?: boolean };
  batch?: { acceptsDelay: boolean; requests: number; bytes: number; windowHours: number };
  cache?: {
    prefix: number;
    lifetime?: Lifetime;
    reuseConfirmed: boolean;
    // A repeated prefix alone is insufficient. Counts refer to one request.
    readTokens: number;
    writeTokens: number;
  };
}>;

export function isModelAvailable(id: unknown, allowAlternative = false): id is ModelId {
  return isModelId(id) && models[id].availability !== "preview" &&
    (models[id].provider !== "Together AI" || allowAlternative === true);
}

function count(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0;
}

export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(time: Usage["time"]): boolean {
  return time === undefined || (!!time && Number.isSafeInteger(time.utcMilliseconds) &&
    Math.abs(time.utcMilliseconds) <= 8640000000000000 &&
    (time.chinesePublicHoliday === undefined || typeof time.chinesePublicHoliday === "boolean"));
}

function limitIssue(u: Usage) {
  if (!isModelId(u?.id)) return "invalid-model";
  const model = models[u.id];
  if (!count(u.input) || !count(u.output) || u.input + u.output === 0) return "invalid-tokens";
  if ("maxInput" in model && u.input > model.maxInput) return "input-overflow";
  if (u.input + u.output > model.context) return "context-overflow";
  if (u.longDecode !== undefined && typeof u.longDecode !== "boolean") return "invalid-long-decode";
  if (u.longDecode && (!model.longDecodeOutput || u.mode !== "standard")) return "unsupported-long-decode";
  const limit = u.longDecode ? model.longDecodeOutput : model.maxOutput;
  if (limit === null) return "unknown-output-limit";
  if (u.output > limit) return "output-overflow";
  return null;
}

export function fitsLimits(u: Usage): boolean {
  return limitIssue(u) === null;
}

// Half-open UTC intervals. An unknown holiday matters only inside a peak window.
export function deepSeekPeriod(time?: Usage["time"]): Exclude<Period, "all"> | null {
  if (!time || !validTime(time)) return null;
  const date = new Date(time.utcMilliseconds);
  const hour = date.getUTCHours();
  if (!Number.isFinite(hour)) return null;
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6 || time.chinesePublicHoliday ||
      !((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10))) return "off-peak";
  return time.chinesePublicHoliday === false ? "peak" : null;
}


function baseIssue(u: Usage) {
  if (!isModelId(u?.id)) return "invalid-model";
  const model = models[u.id];
  if (model.availability === "preview") return "preview";
  if (!isModelAvailable(u.id, u.allowAlternative)) return "alternative-opt-in-required";
  if (u.region !== "default") return "unverified-region";
  if (!model.modes.some(mode => mode === u.mode)) return "unsupported-mode";
  if (!validTime(u.time)) return "invalid-time";
  const date = u.evaluationDate === undefined ? snapshot.observedOn : u.evaluationDate;
  if (!validDate(date)) return "invalid-date";
  if (date < snapshot.observedOn) return "historical-pricing-unverified";
  if (model.provider === "Google" && u.cache !== undefined &&
      date >= snapshot.googleWriteChange.effectiveOn) return "cache-revalidation-required";
  return limitIssue(u);
}

function selectBands(u: Usage) {
  const period = deepSeekPeriod(u.time);
  const date = u.evaluationDate ?? snapshot.observedOn;
  return prices[u.id].bands.filter(b =>
    b.mode === u.mode && date >= b.observedOn &&
    (b.effectiveFrom === null || date >= b.effectiveFrom) &&
    (b.effectiveUntil === null || date < b.effectiveUntil) &&
    u.input >= b.minInput && (b.maxInput === null || u.input <= b.maxInput) &&
    (b.period === "all" || period === null || b.period === period));
}

function batchAllowed(usage: Usage): boolean {
  const { id, batch, mode } = usage;
  const model = models[id];
  if (mode !== "batch" || model.batch !== "supported" || batch?.acceptsDelay !== true ||
      !count(batch.requests) || !batch.requests || !count(batch.bytes) || !batch.bytes ||
      !count(batch.windowHours) || usage.longDecode) return false;

  switch (model.provider) {
    case "OpenAI":
      return batch.windowHours === 24 && batch.requests <= 50000 && batch.bytes <= 200000000;
    case "Anthropic":
      return batch.windowHours === 24 && batch.requests <= 100000 && batch.bytes <= 256000000;
    case "Google":
      return batch.windowHours >= 24; // Target only. No deadline guarantee.
    case "Groq":
      return !usage.cache && batch.windowHours >= 24 && batch.windowHours <= 168;
    default:
      return false; // Includes Mistral's unconfirmed batch tariff and deadline.
  }
}


type Allocation = Readonly<{ uncached: number; reads: number; writes: number }>;

function allocate(u: Usage, bands: readonly Band[]): Allocation | null {
  const c = u.cache;
  if (c === undefined) return { uncached: u.input, reads: 0, writes: 0 };
  const model = models[u.id];
  const policy = cachePolicies[model.provider];
  if (model.cache !== "supported" || policy.minimum === null ||
      policy.storage !== "included" || c?.reuseConfirmed !== true ||
      !count(c.prefix) || c.prefix < policy.minimum || c.prefix > u.input ||
      !count(c.readTokens) || !count(c.writeTokens) ||
      c.readTokens + c.writeTokens > c.prefix ||
      (c.readTokens > 0 && c.readTokens < policy.minimum) ||
      c.readTokens + c.writeTokens < policy.minimum) return null;

  const lifetime = c.lifetime;
  if (policy.write === "ordinary-input") {
    if (lifetime !== undefined || c.writeTokens !== 0) return null;
  } else if (policy.write !== "explicit" || typeof lifetime !== "string" ||
      !bands.every(b => hasRate(b.writes[lifetime]))) return null;
  if (!bands.every(b => hasRate(b.hit))) return null;
  return { uncached: u.input - c.readTokens - c.writeTokens, reads: c.readTokens, writes: c.writeTokens };
}

type PriceIssue = NonNullable<ReturnType<typeof baseIssue>> | "tariff-unavailable" |
  "batch-restrictions" | "cache-batch-conflict" | "cache-unverified" | "rate-unverified";

export type PricingResult =
  | { ok: false; reason: PriceIssue }
  | { ok: true; bands: readonly Band[]; allocation: Allocation; evaluationDate: string;
      basis: "snapshot" | "projection"; range: boolean };

// Future dates project this snapshot. No new rates become active automatically.
export function checkPricing(u: Usage): PricingResult {
  const reason = baseIssue(u);
  if (reason) return { ok: false, reason };
  if (u.mode === "batch" && u.cache && models[u.id].provider === "Groq")
    return { ok: false, reason: "cache-batch-conflict" };
  if (u.mode === "batch" ? !batchAllowed(u) : u.batch !== undefined)
    return { ok: false, reason: "batch-restrictions" };
  const bands = selectBands(u);
  if (!bands.length) return { ok: false, reason: "tariff-unavailable" };
  if (!bands.every(b => hasRate(b.input) && hasRate(b.output)))
    return { ok: false, reason: "rate-unverified" };
  const allocation = allocate(u, bands);
  if (!allocation) return { ok: false, reason: "cache-unverified" };
  const evaluationDate = u.evaluationDate ?? snapshot.observedOn;
  return { ok: true, bands, allocation, evaluationDate, range: bands.length > 1,
    basis: evaluationDate === snapshot.observedOn ? "snapshot" : "projection" };
}

export function applicableBands(u: Usage): readonly Band[] {
  const result = checkPricing(u);
  return result.ok ? result.bands : [];
}

export function hasPricing(u: Usage): boolean {
  return checkPricing(u).ok;
}

export function isCacheEligible(u: Usage): boolean {
  return !!u?.cache && hasPricing(u);
}

export function isBatchEligible(u: Usage): boolean {
  return u?.mode === "batch" && hasPricing(u);
}

const floors: Record<Quality, number> = {
  "Must stay frontier": 3,
  "Good enough is fine": 2,
  "Cheapest that works": 1,
};
const grades: Record<Grade, number> = { Frontier: 3, Standard: 2, "Minimum acceptable": 1 };

export type Request = Usage & {
  task: Task;
  quality: Quality;
  baseline: ModelId;
  effort?: Evidence["effort"] | "Medium" | "Low";
  // True only for a workload matching the documented subtype or evaluation.
  scopeMatches: boolean;
};


function decision(r: Request, scenario?: "routing" | "replacement") {
  if (!isModelId(r?.id) || !isModelId(r.baseline)) return "invalid-model";
  if (!isTask(r.task)) return "invalid-task";
  if (typeof r.quality !== "string" || !Object.prototype.hasOwnProperty.call(floors, r.quality))
    return "invalid-quality";
  if (scenario !== "routing" && r.id === r.baseline) return "same-model";
  if (!scenario && r.scopeMatches !== true) return "scope-mismatch";
  const result = checkPricing(r);
  if (!result.ok) return result.reason;
  const evidence = evidenceFor(r.id, r.task);
  if (evidence.status === "ineligible") return "insufficient-evidence";
  if (evidence.grade && grades[evidence.grade] < floors[r.quality]) return "below-quality-floor";
  if (evidence.status !== "qualified" || !evidence.grade) return "evaluation-required";
  if (r.scopeMatches !== true) return "evaluation-required";
  if (r.effort !== evidence.effort || r.mode !== "standard" || r.cache || r.longDecode)
    return "settings-mismatch";
  return "qualified";
}

// Trial discovery checks the floor and evidence before treating unknown
// scope as conditional. Ordinary recommendation requests still reject it.
export function checkDestination(request: Request, scenario?: "routing" | "replacement") {
  const reason = decision(request, scenario);
  const status: Status = reason === "qualified" ? "qualified" :
    reason === "settings-mismatch" || reason === "evaluation-required" ? "conditional" : "ineligible";
  return { status, reason, eligibleForQualifiedSavings: status === "qualified" };
}

export function checkRecommendation(request: Request) {
  return checkDestination(request);
}

export function recommendationStatus(request: Request): Status {
  return checkRecommendation(request).status;
}
