export const catalogVersion = "2026-12-19-r3";
export const observedOn = "2026-12-19";

export type Provider = "OpenAI" | "Anthropic" | "Google" | "Mistral AI"
  | "DeepSeek" | "Groq" | "Together AI";
export type Support = "supported" | "unsupported" | "unverified";
export type Mode = "standard" | "batch" | "fast" | "flex" | "priority" | "background";
export type Lifetime = "5m" | "1h" | "30m" | "12h";
export type Model = Readonly<{
  id: string;
  name: string;
  provider: Provider;
  revision: string | null;
  role: "Flagship" | "Premium" | "Middle" | "Economy" | "Larger production" | "Preview";
  availability: "listed" | "production" | "preview";
  context: number;
  maxInput?: number;
  maxOutput: number | null;
  longDecodeOutput: number | null;
  modes: readonly Mode[];
  features: readonly string[];
  cache: Support;
  batch: Support;
}>;

export const tasks = [
  "Chat", "Classification / Extraction", "Summarization",
  "Code Generation", "RAG / Q&A", "Agentic / Multi-step",
] as const;
export type Task = typeof tasks[number];
export type Quality = "Must stay frontier" | "Good enough is fine" | "Cheapest that works";
export type Status = "qualified" | "conditional" | "ineligible";
export type Grade = "Frontier" | "Standard" | "Minimum acceptable";
export type Evidence = Readonly<{
  status: Status;
  level: "A" | "B" | "C" | "D";
  grade: Grade | null;
  confidence: "medium" | "low" | null;
  effort: "High" | "xHigh" | "Max" | null;
  rationale: string;
  scope: string;
  limitation: string;
  setting: string | null;
  kind: "benchmark" | "provider-guidance" | "inference" | "insufficient";
  references: readonly string[];
}>;

// Exact USD strings. An absent tariff never participates in arithmetic.
export type Decimal = `${number}`;
export function isDecimal(value: unknown): value is Decimal {
  return typeof value === "string" && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value);
}

export function decimal(value: unknown): Decimal {
  if (!isDecimal(value)) throw new TypeError("Invalid unsigned decimal tariff");
  return value;
}

export type Rate =
  | { readonly status: "published"; readonly usd: Decimal }
  | { readonly status: "derived"; readonly verification: "documented" | "estimate"; readonly usd: Decimal }
  | { readonly status: "unverified" | "unsupported" };
export type Period = "all" | "peak" | "off-peak";
export type TariffDates = Readonly<{
  observedOn: string;
  effectiveFrom: string | null;
  effectiveUntil: string | null; // Exclusive UTC date
}>;
export type Band = TariffDates & Readonly<{
  mode: "standard" | "batch";
  minInput: number;
  maxInput: number | null;
  period: Period;
  input: Rate;
  output: Rate;
  hit: Rate;
  writes: Readonly<Partial<Record<Lifetime, Rate>>>;
}>;
export type CachePolicy = Readonly<{
  minimum: number | null;
  retention: string;
  write: "explicit" | "ordinary-input" | "unverified" | "unsupported";
  storage: "included" | "unverified" | "unsupported"
    | { readonly rate: Rate; readonly unit: "million-token-hour" | "GB-hour" };
}>;
