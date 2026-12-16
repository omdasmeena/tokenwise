import type { ValidatedWorkload } from "@/contracts/workloadSchema";
import { estimate } from "@/domain/cost/estimate";
import { buildPlans, type Review } from "@/domain/cost/plans";

export const date = "2026-12-15";
export const astra: ValidatedWorkload = {
  id: "workload-1", provider: "OpenAI", model: "gpt-6.3-astra", allowAlternative: false,
  monthlyRequests: 100000, inputTokens: 1500, outputTokens: 500,
  task: "Chat", quality: "Good enough is fine", repeatedPrefix: 0, batchEligible: 0,
};
export const carbon: ValidatedWorkload = {
  ...astra, id: "workload-2", provider: "Google", model: "gemini-4-carbon",
  monthlyRequests: 500000, inputTokens: 3000, outputTokens: 1000,
};
export const deepseek: ValidatedWorkload = {
  ...astra, id: "workload-3", provider: "DeepSeek", model: "deepseek-v4-pro", inputTokens: 2000,
};
export const mistral: ValidatedWorkload = {
  ...deepseek, id: "workload-4", provider: "Mistral AI", model: "mistral-large-4-0",
};
export const cacheRow = {
  ...astra, monthlyRequests: 4, inputTokens: 2048, outputTokens: 100, repeatedPrefix: 50,
};
export const reviewed: Review = { task: "Chat", generalChat: true, batchWindow: true, easyPercent: 40 };

export function audit(row = astra, review?: Review) {
  const result = buildPlans(row, date, review);
  if (!result) throw new Error("Expected a priceable workload");
  return result;
}

export function report(rows: ValidatedWorkload[], reviews: Record<string, Review> = {}) {
  const result = estimate(rows, date, reviews);
  if (result.status !== "estimated") throw new Error(result.reason);
  return result;
}

export function priced(row = astra, review?: Review) {
  const result = report([row], review ? { [row.id]: review } : {}).results[0];
  if (result.status !== "priced") throw new Error(result.reason);
  return result;
}

// Independent test-only conversion for comparing sums and signed deltas.
// Reject unexpected precision instead of truncating an engine result.
export function units(amount: string) {
  if (!/^-?\d+(\.\d{1,18})?$/.test(amount)) throw new Error("Invalid USD " + amount);
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole + fraction.padEnd(18, "0"));
}
