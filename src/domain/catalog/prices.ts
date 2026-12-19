import { isModelId, type ModelId } from "./models";
import { isDecimal, decimal, catalogVersion, observedOn, type Band, type CachePolicy, type Decimal, type Provider, type Rate } from "./types";

export const snapshot = {
  version: catalogVersion, observedOn, currency: "USD", unit: "million tokens",
  region: "default", effectiveFrom: null, effectiveUntil: null,
  // A policy start is not the start date of today's prices.
  deepSeekPeakPolicyFrom: "2026-08-16T16:00:00Z",
  deepSeekFlashRevisionOn: "2026-09-10",
  googleWriteChange: { effectiveOn: "2027-01-12", multiplier: "1.25", minimumMinutes: 5 },
} as const;

export const sources = {
  "P1": "https://developers.openai.com/api/docs/pricing",
  "P2": "https://developers.openai.com/api/docs/models/gpt-6.3-astra",
  "P3": "https://developers.openai.com/api/docs/models/gpt-6.2-sol",
  "P4": "https://developers.openai.com/api/docs/models/gpt-6-luna",
  "P5": "https://developers.openai.com/api/docs/guides/prompt-caching",
  "P6": "https://developers.openai.com/api/docs/guides/batch",
  "P7": "https://platform.claude.com/docs/en/about-claude/pricing",
  "P8": "https://platform.claude.com/docs/en/about-claude/models/overview",
  "P9": "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
  "P10": "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
  "P11": "https://aistudio.google.com/docs/pricing",
  "P12": "https://aistudio.google.com/docs/models",
  "P13": "https://aistudio.google.com/docs/models/gemini-4-carbon",
  "P14": "https://aistudio.google.com/docs/models/gemini-4-neon",
  "P15": "https://aistudio.google.com/docs/models/gemini-4-hydrogen",
  "P16": "https://aistudio.google.com/docs/caching",
  "P17": "https://aistudio.google.com/docs/batch-api",
  "P18": "https://docs.mistral.ai/inference/pricing",
  "P19": "https://docs.mistral.ai/models/mistral-large-4-0",
  "P20": "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
  "P21": "https://docs.mistral.ai/models/ministral-3-3b-25-12",
  "P22": "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
  "P23": "https://docs.mistral.ai/inference/batch-processing",
  "P24": "https://api-docs.deepseek.com/quick_start/pricing/",
  "P25": "https://api-docs.deepseek.com/guides/kv_cache/",
  "P26": "https://console.groq.com/docs/models",
  "P27": "https://console.groq.com/docs/model/openai/gpt-oss-120b",
  "P28": "https://console.groq.com/docs/model/openai/gpt-oss-20b",
  "P29": "https://console.groq.com/docs/prompt-caching",
  "P30": "https://console.groq.com/docs/batch",
  "P31": "https://developers.openai.com/api/docs/models/gpt-6.1-terra",
  "P32": "https://developers.openai.com/api/docs/pricing.md",
  "P33": "https://api-docs.deepseek.com/updates/",
  "P34": "https://docs.mistral.ai/llms/inference/pricing/llms.txt",
  "P35": "https://docs.together.ai/docs/serverless/models",
  "P36": "https://docs.together.ai/docs/inference/batch/overview",
  "P37": "https://docs.together.ai/docs/serverless/overview"
} as const;

export const cachePolicies: Readonly<Record<Provider, CachePolicy>> = {
  OpenAI: { minimum: 1024, retention: "30m or 12h via Responses", write: "explicit", storage: "included" },
  Anthropic: { minimum: 512, retention: "5m refreshed on use or 1h", write: "explicit", storage: "included" },
  Google: { minimum: 4096, retention: "Implicit only, up to 24h, best effort", write: "ordinary-input", storage: "included" },
  "Mistral AI": { minimum: null, retention: "Unverified", write: "unverified", storage: "unverified" },
  DeepSeek: { minimum: null, retention: "Persisted units, hours to days", write: "unverified", storage: "unverified" },
  Groq: { minimum: null, retention: "2h idle", write: "ordinary-input", storage: "included" },
  "Together AI": { minimum: null, retention: "Variable eviction", write: "unverified", storage: "unverified" },
};

const unknown = { status: "unverified" } as const;
const unsupported = { status: "unsupported" } as const;
const published = (usd: Decimal): Rate => ({ status: "published", usd: decimal(usd) });
const derived = (usd: Decimal): Rate => ({ status: "derived", verification: "documented", usd: decimal(usd) });
const estimate = (usd: Decimal): Rate => ({ status: "derived", verification: "estimate", usd: decimal(usd) });
const rate = (value: Decimal | Rate) => typeof value === "string" ? published(value) : value;

function band(
  mode: Band["mode"], input: Decimal | Rate, output: Decimal | Rate, hit: Decimal | Rate,
  overrides: Partial<Pick<Band, "period" | "minInput" | "maxInput" | "writes">> = {},
): Band {
  return {
    observedOn, effectiveFrom: snapshot.effectiveFrom, effectiveUntil: snapshot.effectiveUntil,
    mode, input: rate(input), output: rate(output), hit: rate(hit),
    minInput: 0, maxInput: null, period: "all", writes: {}, ...overrides,
  };
}

type Tariff = {
  readonly sources: readonly (keyof typeof sources)[];
  readonly bands: readonly Band[];
};

// Published combined rates take precedence. P7 permits half-price batch
// caching. P23/P30 batch pairs and P36 standard-equivalent pairs are derived.
// Groq hit prices retain the rounded values displayed on its model cards.
export const prices: Readonly<Record<ModelId, Tariff>> = {
  "gpt-6.3-astra": {
    sources: ["P1", "P2", "P5", "P6", "P32"],
    bands: [
      band("standard", "8.00", "40.00", "0.40", {
        maxInput: 272000, writes: { "30m": published("10.00"), "12h": published("20.00") },
      }),
      band("standard", "16.00", "60.00", "0.80", {
        minInput: 272001, writes: { "30m": published("20.00"), "12h": published("40.00") },
      }),
      band("batch", "4.00", "20.00", "0.20", {
        maxInput: 272000, writes: { "30m": published("5.00"), "12h": published("10.00") },
      }),
      band("batch", "8.00", "30.00", "0.40", {
        minInput: 272001, writes: { "30m": published("10.00"), "12h": published("20.00") },
      }),
    ],
  },
  "gpt-6.2-sol": {
    sources: ["P1", "P3", "P5", "P6", "P32"],
    bands: [
      band("standard", "2.00", "10.00", "0.10", {
        maxInput: 272000, writes: { "30m": published("2.50"), "12h": published("5.00") },
      }),
      band("standard", "4.00", "15.00", "0.20", {
        minInput: 272001, writes: { "30m": published("5.00"), "12h": published("10.00") },
      }),
      band("batch", "1.00", "5.00", "0.05", {
        maxInput: 272000, writes: { "30m": published("1.25"), "12h": published("2.50") },
      }),
      band("batch", "2.00", "7.50", "0.10", {
        minInput: 272001, writes: { "30m": published("2.50"), "12h": published("5.00") },
      }),
    ],
  },
  "gpt-6.1-terra": {
    sources: ["P1", "P5", "P6", "P31", "P32"],
    bands: [
      band("standard", "1.00", "5.00", "0.05", {
        maxInput: 272000, writes: { "30m": published("1.25"), "12h": published("2.50") },
      }),
      band("standard", "2.00", "7.50", "0.10", {
        minInput: 272001, writes: { "30m": published("2.50"), "12h": published("5.00") },
      }),
      band("batch", "0.50", "2.50", "0.025", {
        maxInput: 272000, writes: { "30m": published("0.625"), "12h": published("1.25") },
      }),
      band("batch", "1.00", "3.75", "0.05", {
        minInput: 272001, writes: { "30m": published("1.25"), "12h": published("2.50") },
      }),
    ],
  },
  "gpt-6-luna": {
    sources: ["P1", "P4", "P5", "P6", "P32"],
    bands: [
      band("standard", "0.10", "0.50", "0.01", {
        maxInput: 272000, writes: { "30m": published("0.125"), "12h": published("0.25") },
      }),
      band("standard", "0.20", "0.75", "0.02", {
        minInput: 272001, writes: { "30m": published("0.25"), "12h": published("0.50") },
      }),
      band("batch", "0.05", "0.25", "0.005", {
        maxInput: 272000, writes: { "30m": published("0.0625"), "12h": published("0.125") },
      }),
      band("batch", "0.10", "0.375", "0.01", {
        minInput: 272001, writes: { "30m": published("0.125"), "12h": published("0.25") },
      }),
    ],
  },
  "claude-fable-5-2": {
    sources: ["P7", "P8", "P9", "P10"],
    bands: [
      band("standard", "8", "40", "0.20", {
        writes: { "5m": published("10"), "1h": published("16") },
      }),
      band("batch", "4", "20", derived("0.1"), {
        writes: { "5m": derived("5"), "1h": derived("8") },
      }),
    ],
  },
  "claude-opus-5-5": {
    sources: ["P7", "P8", "P9", "P10"],
    bands: [
      band("standard", "4", "20", "0.20", {
        writes: { "5m": published("5"), "1h": published("8") },
      }),
      band("batch", "2", "10", derived("0.1"), {
        writes: { "5m": derived("2.5"), "1h": derived("4") },
      }),
    ],
  },
  "claude-sonnet-5-5": {
    sources: ["P7", "P8", "P9", "P10"],
    bands: [
      band("standard", "2", "10", "0.10", {
        writes: { "5m": published("2.50"), "1h": published("4") },
      }),
      band("batch", "1", "5", derived("0.05"), {
        writes: { "5m": derived("1.25"), "1h": derived("2") },
      }),
    ],
  },
  "claude-haiku-5-5": {
    sources: ["P7", "P8", "P9", "P10"],
    bands: [
      band("standard", "0.10", "0.50", "0.01", {
        maxInput: 100000, writes: { "5m": published("0.125"), "1h": published("0.20") },
      }),
      band("batch", "0.05", "0.25", derived("0.005"), {
        maxInput: 100000, writes: { "5m": derived("0.0625"), "1h": derived("0.1") },
      }),
      band("standard", "0.50", "2.50", "0.05", {
        minInput: 100001, writes: { "5m": published("0.625"), "1h": published("1") },
      }),
      band("batch", "0.25", "1.25", derived("0.025"), {
        minInput: 100001, writes: { "5m": derived("0.3125"), "1h": derived("0.5") },
      }),
    ],
  },
  "gemini-4-carbon": {
    sources: ["P11", "P12", "P13", "P16", "P17"],
    bands: [
      band("standard", "4", "20", "0.20"),
      band("batch", "2", "10", "0.10"),
    ],
  },
  "gemini-4-neon": {
    sources: ["P11", "P12", "P14", "P16", "P17"],
    bands: [
      band("standard", "3", "15", "0.15"),
      band("batch", "1.50", "7.50", "0.075"),
    ],
  },
  "gemini-4-hydrogen": {
    sources: ["P11", "P12", "P15", "P16", "P17"],
    bands: [
      band("standard", "1.50", "7.50", "0.075"),
      band("batch", "0.75", "3.75", "0.0375"),
    ],
  },
  "mistral-large-4-0": {
    sources: ["P18", "P19", "P22", "P23", "P34"],
    bands: [
      band("standard", "0.70", "2.10", "0.07"),
      band("batch", estimate("0.35"), estimate("1.05"), unknown),
    ],
  },
  "mistral-small-4-0-26-03": {
    sources: ["P18", "P20", "P22", "P23", "P34"],
    bands: [
      band("standard", "0.15", "0.60", unknown),
      band("batch", estimate("0.075"), estimate("0.30"), unknown),
    ],
  },
  "ministral-3-3b-25-12": {
    sources: ["P18", "P21", "P22", "P23", "P34"],
    bands: [
      band("standard", "0.10", "0.10", unknown),
      band("batch", estimate("0.05"), estimate("0.05"), unknown),
    ],
  },
  "deepseek-v4-pro": {
    sources: ["P24", "P25", "P33"],
    bands: [
      band("standard", "0.66", "1.98", "0.022", { period: "off-peak" }),
      band("standard", "1.32", "3.96", "0.044", { period: "peak" }),
      band("batch", unknown, unknown, unknown),
    ],
  },
  "deepseek-flash": {
    sources: ["P24", "P25", "P33"],
    bands: [
      band("standard", "0.15", "0.60", "0.003", { period: "off-peak" }),
      band("standard", "0.30", "1.20", "0.006", { period: "peak" }),
      band("batch", unknown, unknown, unknown),
    ],
  },
  "openai/gpt-oss-120b": {
    sources: ["P26", "P27", "P29", "P30"],
    bands: [
      band("standard", "0.33", "0.71", "0.17"),
      band("batch", derived("0.165"), derived("0.355"), unsupported),
    ],
  },
  "openai/gpt-oss-20b": {
    sources: ["P26", "P28", "P29", "P30"],
    bands: [
      band("standard", "0.17", "0.36", "0.09"),
      band("batch", derived("0.085"), derived("0.18"), unsupported),
    ],
  },
  "qwen/qwen3.8-27b": {
    sources: ["P26", "P29", "P30"],
    bands: [
      band("standard", "0.80", "4", unsupported),
      band("batch", unsupported, unsupported, unsupported),
    ],
  },
  "moonshotai/Kimi-K3.1-Pro": {
    sources: ["P35", "P36", "P37"],
    bands: [
      band("standard", "2", "10", "0.20"),
      band("batch", derived("2"), derived("10"), unknown),
    ],
  },
  "zai-org/GLM-5.3": {
    sources: ["P35", "P36", "P37"],
    bands: [
      band("standard", "1.26", "3.96", "0.234"),
      band("batch", derived("1.26"), derived("3.96"), unknown),
    ],
  },
  "Qwen/Qwen3.5-9B": {
    sources: ["P35", "P36", "P37"],
    bands: [
      band("standard", "0.17", "0.25", unsupported),
      band("batch", derived("0.17"), derived("0.25"), unknown),
    ],
  },
};

// Model.modes describes capabilities. This narrower list only describes
// base tariff availability. Eligibility still checks dates and constraints.
export function hasRate(rate?: Rate): rate is Extract<Rate, { usd: Decimal }> {
  return !!rate && (rate.status === "published" ||
    (rate.status === "derived" && rate.verification === "documented")) &&
    isDecimal(rate.usd);
}

export function pricedModes(id: ModelId): readonly Band["mode"][] {
  if (!isModelId(id)) return [];
  return [...new Set(prices[id].bands.filter(b => hasRate(b.input) && hasRate(b.output)).map(b => b.mode))];
}
