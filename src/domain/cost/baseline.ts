import { workloadsSchema, type ValidatedWorkload } from "@/contracts/workloadSchema";
import { checkPricing, hasRate, validDate, type PricingResult } from "../catalog/eligibility";
import { models } from "../catalog/models";
import { prices, snapshot, sources } from "../catalog/prices";
import type { Band, Decimal } from "../catalog/types";
import { addUsd, compareUsd, tokenCost } from "./money";

type Reason = Extract<PricingResult, { ok: false }>["reason"] | "unsupported-units";

function unavailable(reason: Reason) {
  const messages: Partial<Record<Reason, string>> = {
    "unsupported-units": "Only USD per million tokens is supported.",
    "invalid-date": "Use a valid evaluation date in YYYY-MM-DD format.",
    "historical-pricing-unverified": "This date predates the verified pricing snapshot.",
    "unknown-output-limit": "The maximum output length is unverified. A quote requires a confirmed limit.",
    "tariff-unavailable": "No standard tariff covers this date and request size.",
    "rate-unverified": "A required standard input or output rate is unverified.",
    "unsupported-mode": "Standard processing is unavailable for this model.",
  };
  return { kind: "unavailable", reason,
    message: messages[reason] ?? "Catalog restrictions prevent standard pricing (" + reason + ")." } as const;
}

// Tariffs inherit snapshot units. Fail closed if a more specific override conflicts.
export function supportedUnits(value: object) {
  return (!("currency" in value) || value.currency === "USD") &&
    (!("unit" in value) || value.unit === "million tokens");
}

function scenario(band: Band, input: bigint, output: bigint) {
  const { input: inputRate, output: outputRate, mode, minInput, maxInput, period,
    observedOn, effectiveFrom, effectiveUntil } = band;
  const terms = { mode, minInput, maxInput, period, observedOn, effectiveFrom, effectiveUntil };
  if (!hasRate(inputRate) || !hasRate(outputRate)) return null;
  const inputUsd = tokenCost(input, inputRate.usd);
  const outputUsd = tokenCost(output, outputRate.usd);
  return { terms, inputRate, outputRate, inputUsd, outputUsd, totalUsd: addUsd(inputUsd, outputUsd) };
}

function quote(row: ValidatedWorkload, evaluationDate: string, input: bigint, output: bigint) {
  const pricing = checkPricing({
    id: row.model, input: row.inputTokens, output: row.outputTokens,
    mode: "standard", region: snapshot.region, allowAlternative: row.allowAlternative, evaluationDate,
  });
  if (!pricing.ok) return unavailable(pricing.reason);

  const scenarios = [];
  if (!supportedUnits(prices[row.model])) return unavailable("unsupported-units");
  for (const band of pricing.bands) {
    if (band.mode !== "standard") return unavailable("tariff-unavailable");
    if (![band, band.input, band.output].every(supportedUnits)) return unavailable("unsupported-units");
    const item = scenario(band, input, output);
    if (!item) return unavailable("rate-unverified");
    scenarios.push(item);
  }
  // No traffic schedule. Both endpoints must exist if either is time-specific.
  const periods = new Set(scenarios.map(item => item.terms.period));
  if (!(!pricing.range && scenarios.length === 1 && periods.has("all")) &&
      !(pricing.range && scenarios.length === 2 && periods.has("peak") && periods.has("off-peak")))
    return unavailable("tariff-unavailable");

  // Equal totals still describe two periods. Preserve both for audit.
  scenarios.sort((a, b) => compareUsd(a.totalUsd, b.totalUsd));
  return {
    kind: pricing.range ? "range" : "fixed", basis: pricing.basis, scenarios,
    minUsd: scenarios[0].totalUsd, maxUsd: scenarios[scenarios.length - 1].totalUsd,
  } as const;
}

function priceRow(row: ValidatedWorkload, evaluationDate: string) {
  const requests = BigInt(row.monthlyRequests);
  const input = requests * BigInt(row.inputTokens);
  const output = requests * BigInt(row.outputTokens);
  const model = models[row.model];
  return {
    id: row.id, name: row.name ?? "", provider: row.provider, model: row.model,
    apiId: model.id, revision: model.revision, modelName: model.name,
    averageInput: row.inputTokens, averageOutput: row.outputTokens,
    requests: String(requests), inputTokens: String(input), outputTokens: String(output),
    sources: prices[row.model].sources.map(id => ({ id, url: sources[id] })),
    quote: quote(row, evaluationDate, input, output),
  };
}

// Shared snapshot metadata applies to every row. Usage covers all rows,
// whereas expenditure covers only rows with verified quotes.
export function calculateBaseline(input: unknown, evaluationDate: string) {
  if (!validDate(evaluationDate)) return {
    status: "invalid", reason: "invalid-date",
    message: "Check your device date and retry. A valid UTC date (YYYY-MM-DD) is required.",
  } as const;
  if (snapshot.currency !== "USD" || snapshot.unit !== "million tokens") return {
    status: "invalid", reason: "unsupported-units",
    message: "This catalog requires USD per million tokens. Reload to check for a compatible catalog.",
  } as const;
  const parsed = workloadsSchema.safeParse(input);
  if (!parsed.success) return {
    status: "invalid", reason: "invalid-workloads", message: "Select Check inputs, correct the workloads and retry.",
    issues: parsed.error.issues.map(({ path, message }) => ({ path: path.map(String), message })),
  } as const;

  const rows = parsed.data.map(row => priceRow(row, evaluationDate));
  let minUsd: Decimal = "0";
  let maxUsd: Decimal = "0";
  let priced = 0;
  let range = false;
  for (const { quote } of rows) {
    if (quote.kind === "unavailable") continue;
    priced++;
    range ||= quote.kind === "range";
    minUsd = addUsd(minUsd, quote.minUsd);
    maxUsd = addUsd(maxUsd, quote.maxUsd);
  }
  const sum = (field: "requests" | "inputTokens" | "outputTokens") =>
    String(rows.reduce((total, row) => total + BigInt(row[field]), BigInt(0)));
  const amount = { kind: range ? "range" : "fixed", minUsd, maxUsd } as const;
  const shared = {
    catalogVersion: snapshot.version, currency: snapshot.currency, unit: snapshot.unit,
    observedOn: snapshot.observedOn, evaluationDate, region: snapshot.region,
    assumptions: [
      "Standard on-demand usage in the default region. No discounts, cache hits or batch rates.",
      "Each request uses the average billable token counts. Actual sizes may cross pricing thresholds or model limits.",
      ...(range ? ["Traffic timing is unknown. The range covers all off-peak through all peak usage."] : []),
      ...(priced && evaluationDate > snapshot.observedOn ? ["Projected pricing uses the observed snapshot. Rates have not been reverified for the evaluation date."] : []),
    ],
    rows, priced, unavailable: rows.length - priced,
    requests: sum("requests"), inputTokens: sum("inputTokens"), outputTokens: sum("outputTokens"),
  } as const;
  if (priced === rows.length)
    return { ...shared, status: "complete", total: amount, subtotal: null } as const;
  if (priced)
    return { ...shared, status: "partial", total: null, subtotal: amount } as const;
  return { ...shared, status: "unavailable", total: null, subtotal: null } as const;
}

export type Baseline = Exclude<ReturnType<typeof calculateBaseline>, { status: "invalid" }>;
