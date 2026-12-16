import { extraction, fieldKeys, type IntakeField, type Source } from "@/contracts/intake";
import { isModelId, models } from "@/domain/catalog/models";
import { outputBytes } from "./body";
import { IntakeError } from "./errors";

const providers = [...new Set(Object.values(models).map(m => m.provider))];

function invalid(): never {
  throw new IntakeError("invalid_output");
}

export function normalize(text: string, description: string) {
  if (typeof text !== "string" || text.length > outputBytes ||
      Buffer.byteLength(text) > outputBytes) invalid();
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { invalid(); }
  const result = extraction.safeParse(raw);
  if (!result.success) invalid();

  // A lexical cross-check, not a claim that units or field mappings are correct.
  // Match a complete numeric token before removing thousands separators.
  // In particular "1,000" is not evidence for either 1 or 0.
  const numbers = new Set<string>();
  for (const token of description.match(/(?<![\w.$-])\d+(?:[.,]\d+)*(?!\w)/g) ?? []) {
    if (/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(token))
      numbers.add(token.replaceAll(",", "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""));
  }
  const workloads = result.data.workloads.map(({ inferred, ...fields }) => {
    const warnings: string[] = [];
    const { inputTokens, outputTokens } = fields;
    if (inputTokens === 0 && outputTokens === 0) invalid();
    if (fields.name !== null && (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(fields.name) ||
        !description.includes(fields.name))) invalid();

    const provider = providers.find(p => p === fields.provider) ?? null;
    if (fields.provider !== null && !provider) warnings.push("unknown_provider");
    let model = isModelId(fields.model) ? fields.model : null;
    if (fields.model !== null && !model) warnings.push("unknown_model");
    if (model && models[model].availability === "preview") {
      model = null;
      warnings.push("preview_model");
    }
    if (model) {
      const info = models[model];
      if (provider && info.provider !== provider) invalid();
      if ((inputTokens ?? 0) + (outputTokens ?? 0) > info.context ||
          (info.maxOutput !== null && outputTokens !== null && outputTokens > info.maxOutput)) invalid();
      if (info.maxOutput === null) warnings.push("unknown_output_limit");
    }
    if (provider === "Together AI" || (model && models[model].provider === "Together AI"))
      warnings.push("alternative_opt_in_required");

    for (const key of ["monthlyRequests", "inputTokens", "outputTokens", "repeatedPrefix", "batchEligible"] as const) {
      const value = fields[key];
      if (value !== null && !numbers.has(String(value))) {
        fields[key] = null;
        warnings.push("unconfirmed_" + key);
      }
    }
    const values = { ...fields, provider, model };
    const provenance = {} as Record<IntakeField, Source>;
    for (const key of fieldKeys) {
      const value = values[key];
      provenance[key] = value === null ? "missing" :
        inferred.includes(key) || (typeof value === "string" && !description.includes(value)) ? "inferred" : "explicit";
    }
    return { values, provenance, warnings };
  });
  return { reviewRequired: true, workloads } as const;
}
