import "server-only";
import { z } from "zod";
import { isWorkloadId, maxWorkloads } from "@/contracts/workload";
import { workloadsSchema } from "@/contracts/workloadSchema";
import { validDate } from "@/domain/catalog/eligibility";
import { isModelId, models } from "@/domain/catalog/models";
import { catalogVersion, isDecimal, tasks } from "@/domain/catalog/types";
import { estimate } from "@/domain/cost/estimate";

const engineVersion = "tokenwise-v1";
const reviews = z.record(z.string().refine(isWorkloadId), z.strictObject({
  task: z.enum(tasks),
  generalChat: z.boolean().optional(),
  batchWindow: z.boolean().optional(),
  easyPercent: z.int().min(0).max(100).optional(),
})).refine(value => Object.keys(value).length <= maxWorkloads);

// Never accept browser-calculated money. The caller supplies the server's UTC date.
export function validateSnapshotInput(input: unknown, assumptions: unknown) {
  const rows = workloadsSchema.parse(input);
  const checked = reviews.parse(assumptions);
  for (const [id, review] of Object.entries(checked)) {
    if (!rows.some(row => row.id === id && row.task === review.task))
      throw new Error("Invalid review");
  }
  return { rows, checked };
}

export function privateSnapshot(input: unknown, evaluationDate: string, assumptions: unknown = {}) {
  const { rows, checked } = validateSnapshotInput(input, assumptions);
  const result = estimate(rows, evaluationDate, checked);
  if (result.status !== "estimated") throw new Error("Invalid estimate");
  return {
    snapshot_version: 1, catalog_version: catalogVersion, engine_version: engineVersion,
    evaluation_date: evaluationDate, rows_json: rows, result_json: result,
  } as const;
}

// Reject extra keys at every level, including workload names and private IDs.
// The future publisher must construct this projection from the server result,
// check its financial consistency and bind the exact preview digest to consent.
const identity = z.strictObject({
  provider: z.string(), model: z.string(),
}).refine(({ provider, model }) => isModelId(model) && models[model].provider === provider &&
  models[model].availability !== "preview");
const count = z.string().regex(/^(0|[1-9][0-9]{0,31})$/);
const usd = z.string().max(96).refine(isDecimal);
const signed = z.string().max(96).refine(value => isDecimal(value.replace(/^-/, "")));
const amounts = z.strictObject({ offPeak: usd, peak: usd });
const change = z.strictObject({ offPeak: signed, peak: signed });
const saving = z.strictObject({ monthly: amounts, annual: amounts });

export const publicSnapshotV1 = z.strictObject({
  version: z.literal(1),
  engineVersion: z.literal(engineVersion),
  // Preserve immutable r2 projections without repricing them under the r3 grades.
  catalogVersion: z.literal([catalogVersion, "2026-12-15-r2"]),
  evaluationDate: z.string().refine(validDate),
  workloads: z.array(z.strictObject({
    current: identity,
    proposed: z.array(identity).max(2),
    monthlyRequests: z.int().positive(),
    inputTokens: z.int().nonnegative(),
    outputTokens: z.int().nonnegative(),
    monthlyInputTokens: count,
    monthlyOutputTokens: count,
    easyPercent: z.int().min(0).max(100).nullable(),
    savings: saving.nullable(),
  })).min(1).max(maxWorkloads),
  totals: z.strictObject({
    priced: z.int().min(1).max(maxWorkloads),
    baseline: amounts, optimized: amounts, withCommitment: amounts,
    savings: saving,
    deltas: z.strictObject({
      replacement: change, routing: change, caching: change, batch: change, commitment: change,
    }),
  }),
});

export type PublicSnapshotV1 = z.infer<typeof publicSnapshotV1>;
