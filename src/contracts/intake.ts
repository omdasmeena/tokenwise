import { z } from "zod";
import { tasks } from "@/domain/catalog/types";
import { isPercentage, maxWorkloads, qualities } from "./workload";

export const intakeRequest = z.strictObject({
  description: z.string().max(2000).trim().min(1),
});

// A null is always missing. The compact wire format lists inferred fields
// separately so the provider need not emit a source object for every value.
const fields = z.strictObject({
  name: z.string().max(100).nullable(),
  provider: z.string().max(64).nullable(),
  model: z.string().max(128).nullable(),
  monthlyRequests: z.int().positive().nullable(),
  inputTokens: z.int().nonnegative().nullable(),
  outputTokens: z.int().nonnegative().nullable(),
  task: z.enum(tasks).nullable(),
  quality: z.enum(qualities).nullable(),
  repeatedPrefix: z.number().min(0).max(100).refine(isPercentage).nullable(),
  batchEligible: z.number().min(0).max(100).refine(isPercentage).nullable(),
});

export const fieldKeys = fields.keyof().options;
export const extraction = z.strictObject({
  workloads: z.array(fields.extend({
    inferred: z.array(fields.keyof()).max(fieldKeys.length),
  })).min(1).max(maxWorkloads),
});

export type IntakeField = typeof fieldKeys[number];
export type Source = "explicit" | "inferred" | "missing";
