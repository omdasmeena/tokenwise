import type { ModelId } from "@/domain/catalog/models";
import type { Provider, Quality, Task } from "@/domain/catalog/types";

// Keep incomplete edits (including cleared numeric inputs) until validation.
export type WorkloadDraft = {
  id: string;
  name: string;
  provider: Provider;
  model: ModelId | "";
  allowAlternative: boolean;
  monthlyRequests: string;
  inputTokens: string;
  outputTokens: string;
  task: Task;
  quality: Quality;
  repeatedPrefix: string;
  batchEligible: string;
};

export type ModelOption = {
  id: ModelId;
  provider: Provider;
  name: string;
  alternative: boolean;
  warnings: string[];
};
