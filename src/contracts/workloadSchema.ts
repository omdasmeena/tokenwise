import { z } from "zod";
import { isModelId, models, type ModelId } from "@/domain/catalog/models";
import { tasks, type Provider } from "@/domain/catalog/types";
import { isPercentage, isWorkloadId, maxWorkloads, qualities, type EditableWorkload, type WorkloadDraft } from "./workload";

const providers = new Set<string>(Object.values(models).map(model => model.provider));
const integer = /^\d+$/;

// Accept decimal UI strings and already parsed numbers from trusted JSON parsers.
// Check syntax before conversion so an empty string can never become zero.
function quantity(kind: "requests" | "tokens" | "percent") {
  const percentage = kind === "percent";
  const message = percentage ? "Enter 0 to 100 with at most one decimal place."
    : kind === "requests" ? "Enter a positive whole number of requests."
    : "Enter a whole number of tokens, zero or more.";
  return z.union([z.string(), z.number()]).refine(raw => {
    if (percentage) return isPercentage(raw);
    if (!integer.test(String(raw))) return false;
    const n = Number(raw);
    return Number.isSafeInteger(n) && n >= (kind === "requests" ? 1 : 0);
  }, message);
}

const fields = z.strictObject({
  id: z.string().refine(isWorkloadId, "Invalid workload ID."),
  name: z.string().max(100, "Use at most 100 characters.").optional(),
  provider: z.custom<Provider>(value => typeof value === "string" && providers.has(value), "Choose a provider."),
  model: z.custom<ModelId>(isModelId, "Choose an available model."),
  allowAlternative: z.boolean(),
  task: z.enum(tasks),
  quality: z.enum(qualities),
  monthlyRequests: quantity("requests"),
  inputTokens: quantity("tokens"),
  outputTokens: quantity("tokens"),
  repeatedPrefix: quantity("percent"),
  batchEligible: quantity("percent"),
});

export const workloadSchema = fields.superRefine((row, ctx) => {
  function error(field: keyof WorkloadDraft, message: string) {
    ctx.addIssue({ code: "custom", path: [field], message });
  }
  const input = Number(row.inputTokens);
  const output = Number(row.outputTokens);
  const countsValid = integer.test(String(row.inputTokens)) && integer.test(String(row.outputTokens))
    && Number.isSafeInteger(input) && Number.isSafeInteger(output);
  if (countsValid && input + output === 0) {
    for (const field of ["inputTokens", "outputTokens"] as const)
      error(field, "Input and output cannot both be zero.");
  }
  if (row.provider === "Together AI" && !row.allowAlternative)
    error("allowAlternative", "Opt in before using Together AI.");
  if (!isModelId(row.model) || !providers.has(row.provider)) return;
  const model = models[row.model];
  if (model.provider !== row.provider) return error("model", "Choose a model from this provider.");
  if (model.availability === "preview") return error("model", "Preview models are unavailable.");

  // Unknown limits affect quote eligibility, not the validity of the user's data.
  if (model.maxOutput !== null && integer.test(String(row.outputTokens)) &&
      Number.isSafeInteger(output) && output > model.maxOutput)
    error("outputTokens", "This model allows up to " + model.maxOutput.toLocaleString("en-US") + " output tokens.");
  if (countsValid && "maxInput" in model && input > model.maxInput)
    error("inputTokens", "This model allows up to " + model.maxInput.toLocaleString("en-US") + " input tokens.");
  if (countsValid && input + output > model.context) {
    for (const field of ["inputTokens", "outputTokens"] as const)
      error(field, "Combined tokens exceed the " + model.context.toLocaleString("en-US") + " token context window.");
  }
}).transform(row => ({
  ...row,
  monthlyRequests: Number(row.monthlyRequests),
  inputTokens: Number(row.inputTokens),
  outputTokens: Number(row.outputTokens),
  repeatedPrefix: Number(row.repeatedPrefix),
  batchEligible: Number(row.batchEligible),
}));

export type ValidatedWorkload = z.infer<typeof workloadSchema>;

// Check identity independently so other invalid fields cannot hide duplicate IDs.
export const workloadsSchema = z.array(z.unknown()).transform((rows, ctx) => {
  const valid: ValidatedWorkload[] = [];
  const seen = new Set<string>();
  if (!rows.length || rows.length > maxWorkloads)
    ctx.addIssue({ code: "custom", path: [], message: `Enter 1 to ${maxWorkloads} workloads.` });

  for (const [index, row] of rows.entries()) {
    if (row && typeof row === "object" && "id" in row && isWorkloadId(row.id)) {
      if (seen.has(row.id))
        ctx.addIssue({ code: "custom", path: [index, "id"], message: "Duplicate workload ID." });
      seen.add(row.id);
    }
    const result = workloadSchema.safeParse(row);
    if (result.success) valid.push(result.data);
    else for (const issue of result.error.issues) {
      ctx.addIssue({ code: "custom", path: [index, ...issue.path], message: issue.message });
    }
  }
  return valid;
});

export type FieldErrors = Partial<Record<keyof WorkloadDraft, string>>;

export function validateWorkloads(rows: readonly EditableWorkload[]) {
  const result = workloadsSchema.safeParse(rows);
  const errors: FieldErrors[] = rows.map(() => ({}));
  const collection: string[] = [];
  if (!result.success) {
    for (const issue of result.error.issues) {
      const [index, field] = issue.path;
      if (typeof index === "number" && typeof field === "string" && errors[index])
        errors[index][field as keyof WorkloadDraft] ??= issue.message;
      else collection.push(issue.message);
    }
  }
  return { result, errors, collection };
}
