import { extraction, fieldKeys, reviewDraft, type IntakeField, type Source } from "@/contracts/intake";
import { models, type ModelId } from "@/domain/catalog/models";
import { verifyQuantities } from "./quantities";
import { outputBytes, providerJson } from "./body";
import { IntakeError } from "./errors";

const providers = [...new Set(Object.values(models).map(m => m.provider))];

function identity(value: string) {
  return value.trim().toLowerCase().replace(/[-_ ]+/g, " ");
}

function lookup(value: string | null): ModelId | null {
  if (!value) return null;
  const matches = Object.values(models).filter(m =>
    [m.id, m.name].some(alias => identity(alias) === identity(value)));
  return matches.length === 1 ? matches[0].id : null;
}

function mentions(text: string, id: ModelId) {
  const source = text.toLowerCase();
  return [id, models[id].name].some(alias => {
    const literal = identity(alias).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(?<![\\w/-])" + literal.replaceAll(" ", "[-_ ]+") + "(?![\\w/-]|\\.\\d)").test(source);
  });
}

function hasLabel(text: string, name: string) {
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?<![\\p{L}\\p{N}_])" + literal + "(?![\\p{L}\\p{N}_])", "u").test(text);
}

function invalid(): never {
  throw new IntakeError("invalid_output");
}

export function normalize(text: string, description: string) {
  if (typeof text !== "string" || text.length > outputBytes ||
      Buffer.byteLength(text) > outputBytes) invalid();
  let raw: unknown;
  try { raw = providerJson(text, "extraction"); } catch { invalid(); }
  const result = extraction.safeParse(raw);
  if (!result.success) invalid();

  const rows = result.data.workloads;
  const segments = description.split(/(?:[.!?;]\s+|\n+)/).filter(Boolean);
  const workloads = rows.map(({ inferred, ...fields }, index) => {
    const derived = new Set<string>(inferred);
    const warnings: string[] = [];
    const { inputTokens, outputTokens } = fields;
    if (fields.name !== null && (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(fields.name) ||
        !hasLabel(description, fields.name))) invalid();

    const provider = providers.find(p => p === fields.provider) ?? null;
    if (fields.provider !== null && !provider) warnings.push("unknown_provider");
    let model = lookup(fields.model);
    if (fields.model !== null && !model) warnings.push("unknown_model");
    if (model && models[model].availability === "preview") {
      model = null;
      warnings.push("preview_model");
    }
    if (model) {
      const info = models[model];
      if (provider && info.provider !== provider) invalid();
      if (("maxInput" in info && (inputTokens ?? 0) > info.maxInput) ||
          (inputTokens ?? 0) + (outputTokens ?? 0) > info.context ||
          (info.maxOutput !== null && outputTokens !== null && outputTokens > info.maxOutput)) invalid();
      if (info.maxOutput === null) warnings.push("unknown_output_limit");
    }
    if (provider === "Together AI" || (model && models[model].provider === "Together AI"))
      warnings.push("alternative_opt_in_required");

    // Separate clearly anchored sentences; otherwise avoid guessing how to
    // distribute a shared count or conflicting values between rows.
    const named = fields.name;
    const local = rows.length === 1 ? [description] : segments.filter(segment =>
      named ? hasLabel(segment, named) : model && mentions(segment, model));
    const anchor = local.length === 1 ? local[0] : "";
    const shared = rows.some((other, otherIndex) => {
      if (otherIndex === index) return false;
      if (other.name) return other.name !== named && hasLabel(anchor, other.name);
      const otherModel = lookup(other.model);
      return otherModel && mentions(anchor, otherModel);
    });
    const evidence = rows.length > 1 && shared && !/\beach\b/i.test(anchor) ? "" : anchor;
    if (model && !mentions(anchor, model)) {
      model = null;
      if (!warnings.length) warnings.push("verify_model_identity");
    }
    if (fields.quality && (!evidence.includes(fields.quality) || derived.has("quality"))) {
      fields.quality = null;
      warnings.push("confirm_quality_requirement");
    }
    const combined = rows.length > 1 && /\b(combined|across|in total)\b/i.test(evidence);
    if (combined && fields.monthlyRequests !== null) {
      fields.monthlyRequests = null;
      warnings.push("supply_per_workload_volume");
    }
    verifyQuantities(evidence, fields, derived, warnings);
    const values = { ...fields, provider, model };
    const provenance = {} as Record<IntakeField, Source>;
    for (const key of fieldKeys) {
      const value = values[key];
      provenance[key] = value === null ? "missing" :
        derived.has(key) || (typeof value === "string" && !evidence.includes(value)) ? "inferred" : "explicit";
    }
    if (fieldKeys.every(key => values[key] === null)) warnings.push("clarify_or_split_workloads");
    return { values, provenance, warnings };
  });
  const draft = reviewDraft.safeParse({ reviewRequired: true, workloads });
  if (!draft.success) invalid();
  return draft.data;
}
