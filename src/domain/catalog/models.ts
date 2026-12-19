import type { Model, Provider } from "./types";

// Sizes published in K/M are interpreted conservatively as decimal units.
// Only explicitly documented capabilities are listed. Unknown revisions remain null.
// P2-P4 and P31 model cards, supported features. These are model-level
// capabilities, not endpoint guarantees. Terra tools require Responses.
// Luna Chat Completions functions require reasoning effort "none".
const openAIFeatures = ["text", "reasoning", "image input", "function calling", "structured outputs"] as const;

export const models = {
  "gpt-6.3-astra": {
    id: "gpt-6.3-astra", name: "GPT-6.3 Astra", provider: "OpenAI",
    revision: null, role: "Flagship", availability: "listed",
    context: 1050000, maxInput: 922000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch", "fast", "background"], features: openAIFeatures,
    cache: "supported", batch: "supported",
  },
  "gpt-6.2-sol": {
    id: "gpt-6.2-sol", name: "GPT-6.2 Sol", provider: "OpenAI",
    revision: null, role: "Middle", availability: "listed",
    context: 1050000, maxInput: 922000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch", "fast", "background"], features: openAIFeatures,
    cache: "supported", batch: "supported",
  },
  "gpt-6.1-terra": {
    id: "gpt-6.1-terra", name: "GPT-6.1 Terra", provider: "OpenAI",
    revision: null, role: "Middle", availability: "listed",
    context: 1050000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch", "fast", "background", "flex"], features: openAIFeatures,
    cache: "supported", batch: "supported",
  },
  "gpt-6-luna": {
    id: "gpt-6-luna", name: "GPT-6 Luna", provider: "OpenAI",
    revision: null, role: "Economy", availability: "listed",
    context: 1050000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch", "fast", "background", "flex"], features: openAIFeatures,
    cache: "supported", batch: "supported",
  },
  "claude-fable-5-2": {
    id: "claude-fable-5-2", name: "Claude Fable 5.2", provider: "Anthropic",
    revision: null, role: "Flagship", availability: "listed",
    context: 1000000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "claude-opus-5-5": {
    id: "claude-opus-5-5", name: "Claude Opus 5.5", provider: "Anthropic",
    revision: null, role: "Premium", availability: "listed",
    context: 1000000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "claude-sonnet-5-5": {
    id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", provider: "Anthropic",
    revision: null, role: "Middle", availability: "listed",
    context: 1000000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "claude-haiku-5-5": {
    id: "claude-haiku-5-5", name: "Claude Haiku 5.5", provider: "Anthropic",
    revision: null, role: "Economy", availability: "listed",
    context: 1000000, maxOutput: 128000, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "gemini-4-carbon": {
    id: "gemini-4-carbon", name: "Gemini 4 Carbon", provider: "Google",
    revision: null, role: "Flagship", availability: "listed",
    context: 1048576, maxOutput: 65536, longDecodeOutput: 1048576,
    modes: ["standard", "batch", "flex", "priority"], features: ["text", "implicit caching", "long decode"],
    cache: "supported", batch: "supported",
  },
  "gemini-4-neon": {
    id: "gemini-4-neon", name: "Gemini 4 Neon", provider: "Google",
    revision: null, role: "Middle", availability: "listed",
    context: 1048576, maxOutput: 65536, longDecodeOutput: 1048576,
    modes: ["standard", "batch", "flex", "priority"], features: ["text", "implicit caching", "long decode"],
    cache: "supported", batch: "supported",
  },
  "gemini-4-hydrogen": {
    id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", provider: "Google",
    revision: null, role: "Economy", availability: "listed",
    context: 1048576, maxOutput: 65536, longDecodeOutput: 1048576,
    modes: ["standard", "batch", "flex", "priority"], features: ["text", "implicit caching", "long decode"],
    cache: "supported", batch: "supported",
  },
  "mistral-large-4-0": {
    id: "mistral-large-4-0", name: "Mistral Large 4", provider: "Mistral AI",
    revision: null, role: "Flagship", availability: "listed",
    context: 1000000, maxOutput: null, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "mistral-small-4-0-26-03": {
    id: "mistral-small-4-0-26-03", name: "Mistral Small 4", provider: "Mistral AI",
    revision: null, role: "Middle", availability: "listed",
    context: 256000, maxOutput: null, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "unverified", batch: "supported",
  },
  "ministral-3-3b-25-12": {
    id: "ministral-3-3b-25-12", name: "Ministral 3 (3B)", provider: "Mistral AI",
    revision: null, role: "Economy", availability: "listed",
    context: 256000, maxOutput: null, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "unverified", batch: "supported",
  },
  "deepseek-v4-pro": {
    id: "deepseek-v4-pro", name: "DeepSeek-V4-Pro-0813", provider: "DeepSeek",
    revision: "DeepSeek-V4-Pro-0813", role: "Flagship", availability: "listed",
    context: 1000000, maxOutput: 384000, longDecodeOutput: null,
    modes: ["standard"], features: ["text", "thinking", "non-thinking"],
    cache: "supported", batch: "unverified",
  },
  "deepseek-flash": {
    id: "deepseek-flash", name: "DeepSeek-V4.1-Flash-1214", provider: "DeepSeek",
    revision: "DeepSeek-V4.1-Flash-1214", role: "Economy", availability: "listed",
    context: 1000000, maxOutput: 384000, longDecodeOutput: null,
    modes: ["standard"], features: ["text", "thinking", "non-thinking"],
    cache: "supported", batch: "unverified",
  },
  "openai/gpt-oss-120b": {
    id: "openai/gpt-oss-120b", name: "GPT OSS 120B", provider: "Groq",
    revision: null, role: "Larger production", availability: "production",
    context: 131072, maxOutput: 65536, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "openai/gpt-oss-20b": {
    id: "openai/gpt-oss-20b", name: "GPT OSS 20B", provider: "Groq",
    revision: null, role: "Economy", availability: "production",
    context: 131072, maxOutput: 65536, longDecodeOutput: null,
    modes: ["standard", "batch"], features: ["text"],
    cache: "supported", batch: "supported",
  },
  "qwen/qwen3.8-27b": {
    id: "qwen/qwen3.8-27b", name: "Qwen3.8-27B", provider: "Groq",
    revision: null, role: "Preview", availability: "preview",
    context: 131072, maxOutput: 16384, longDecodeOutput: null,
    modes: ["standard"], features: ["text"],
    cache: "unsupported", batch: "unsupported",
  },
  "moonshotai/Kimi-K3.1-Pro": {
    id: "moonshotai/Kimi-K3.1-Pro", name: "Kimi K3.1 Pro", provider: "Together AI",
    revision: null, role: "Premium", availability: "listed",
    context: 1048576, maxOutput: null, longDecodeOutput: null,
    modes: ["standard"], features: ["text"],
    cache: "supported", batch: "unverified",
  },
  "zai-org/GLM-5.3": {
    id: "zai-org/GLM-5.3", name: "GLM-5.3", provider: "Together AI",
    revision: null, role: "Middle", availability: "listed",
    context: 1048575, maxOutput: null, longDecodeOutput: null,
    modes: ["standard"], features: ["text"],
    cache: "supported", batch: "unverified",
  },
  "Qwen/Qwen3.5-9B": {
    id: "Qwen/Qwen3.5-9B", name: "Qwen3.5 9B", provider: "Together AI",
    revision: null, role: "Economy", availability: "listed",
    context: 262144, maxOutput: null, longDecodeOutput: null,
    modes: ["standard"], features: ["text"],
    cache: "unsupported", batch: "unverified",
  },
} as const satisfies Record<string, Model>;

export type ModelId = keyof typeof models;
export function isModelId(id: unknown): id is ModelId {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(models, id);
}

export const coverageNotes = {
  DeepSeek: "Two direct revisions. Legacy Flash aliases are excluded.",
  Groq: "Two production text models. Qwen is preview only.",
  "Together AI": "Separate alternative host. Requires explicit opt-in.",
} as const;

// Use this key for persistence and joins. The current API IDs are unique
// across hosts, so existing single-ID callers can keep their lookup.
export function modelKey(provider: Provider, apiId: string): string {
  return JSON.stringify([provider, apiId]);
}

const byHost = new Map(Object.values(models).map(model =>
  [modelKey(model.provider, model.id), model.id] as const));

export function resolveModel(provider: Provider, apiId: string): ModelId | undefined {
  if (typeof provider !== "string" || typeof apiId !== "string") return undefined;
  return byHost.get(modelKey(provider, apiId));
}
