import { isModelId, type ModelId } from "./models";
import { tasks, type Evidence, type Task } from "./types";

const cells = {
  "Q/A/F": ["qualified", "A", "Frontier"],
  "Q/A/St": ["qualified", "A", "Standard"],
  "C/A/U": ["conditional", "A", null],
  "C/B/U": ["conditional", "B", null],
  "C/C/U": ["conditional", "C", null],
  "I/C/U": ["ineligible", "C", null],
  "I/D/U": ["ineligible", "D", null],
} as const;

type Cell = keyof typeof cells;
type Signal = readonly [Cell, string, string, string?];
const none: Signal = ["I/D/U", "", "No verified task match"];

// MODEL_TIERS.md r3, ordered as tasks. Settings apply to cited scopes only.
const matrix: Record<ModelId, readonly [Signal, Signal, Signal, Signal, Signal, Signal]> = {
  "gpt-6.3-astra": [
    ["Q/A/F", "B12", "General preference rank 1", "Max"],
    none,
    none,
    ["C/B/U", "G1", "App changes", "Medium"],
    none,
    ["C/B/U", "G1 B4 B5", "Repeated coding tests"],
  ],
  "gpt-6.2-sol": [
    none,
    none,
    none,
    ["C/B/U", "G1", "Feature implementation", "Medium"],
    none,
    ["C/B/U", "G1", "Multi-step revisions", "xHigh"],
  ],
  "gpt-6.1-terra": [
    none,
    none,
    ["C/B/U", "G1", "Concise summaries"],
    ["C/B/U", "G1", "Focused bug fixes", "Medium"],
    none,
    ["C/B/U", "G1 P31", "Desktop navigation", "Medium"],
  ],
  "gpt-6-luna": [
    none,
    ["C/B/U", "G1", "Predictable field extraction and triage", "Low"],
    none,
    ["C/C/U", "G1", "Small file edits", "Low"],
    none,
    ["C/B/U", "G1", "Bounded cross-app follow-up", "xHigh"],
  ],
  "claude-fable-5-2": [
    ["Q/A/St", "B12", "General preference rank 6", "Max"],
    none,
    none,
    none,
    none,
    ["C/A/U", "B4", "Terminal-Bench 4.1"],
  ],
  "claude-opus-5-5": [
    ["Q/A/St", "B12", "General preference rank 8", "High"],
    none,
    none,
    ["C/B/U", "P7", "Long-running coding"],
    none,
    ["C/A/U", "B4", "Terminal-Bench 4.1"],
  ],
  "claude-sonnet-5-5": [
    none,
    none,
    none,
    ["C/C/U", "B2", "Repository coding proxy"],
    none,
    ["C/A/U", "B2 B13", "Terminal-Bench 4.0"],
  ],
  "claude-haiku-5-5": [
    none,
    ["C/B/U", "G2 P7", "Classification and extraction"],
    ["C/B/U", "B13", "Routine summaries"],
    none,
    none,
    ["C/C/U", "G2", "Delegated subagent work"],
  ],
  "gemini-4-carbon": [
    ["Q/A/F", "B12", "General preference rank 2", "High"],
    none,
    none,
    ["C/B/U", "P13", "Complex software engineering"],
    none,
    ["C/B/U", "P13", "Autonomous multi-step tasks"],
  ],
  "gemini-4-neon": [
    ["Q/A/St", "B12", "General preference rank 4", "xHigh"],
    none,
    none,
    ["C/B/U", "P14", "Complex software engineering"],
    none,
    ["C/A/U", "B4", "Terminal-Bench 4.1"],
  ],
  "gemini-4-hydrogen": [
    none,
    none,
    none,
    ["C/B/U", "P15", "Everyday coding"],
    none,
    ["C/B/U", "P15", "Everyday agents"],
  ],
  "mistral-large-4-0": [
    none,
    none,
    none,
    ["C/C/U", "B7", "Coding Agent Index proxy"],
    none,
    ["C/C/U", "B7", "Coding agents"],
  ],
  "mistral-small-4-0-26-03": [
    none,
    none,
    none,
    none,
    none,
    none,
  ],
  "ministral-3-3b-25-12": [
    none,
    none,
    none,
    none,
    none,
    none,
  ],
  "deepseek-v4-pro": [
    none,
    none,
    none,
    ["C/C/U", "B6", "Repository task proxy", "Max"],
    none,
    ["C/C/U", "B6", "DeepSeek Harness minimal", "Max"],
  ],
  "deepseek-flash": [
    none,
    none,
    none,
    ["C/C/U", "B9", "Claude Code proxy"],
    none,
    ["C/A/U", "B9", "Terminal-Bench 4.1 via Claude Code"],
  ],
  "openai/gpt-oss-120b": [
    none,
    none,
    none,
    ["C/C/U", "B14", "LiveCodeBench v6 on base weights"],
    none,
    none,
  ],
  "openai/gpt-oss-20b": [
    none,
    none,
    none,
    ["C/C/U", "B14", "LiveCodeBench v6 on base weights"],
    none,
    none,
  ],
  "qwen/qwen3.8-27b": [
    none,
    none,
    none,
    ["I/C/U", "B8 P26", "Preview SWE-bench Pro"],
    none,
    ["I/C/U", "B8 P26", "Preview Terminal Bench 2.1"],
  ],
  "moonshotai/Kimi-K3.1-Pro": [
    none,
    none,
    none,
    ["C/C/U", "B16", "Terminal coding proxy", "Max"],
    ["C/C/U", "B16", "OfficeQA Pro v2 PDF images", "Max"],
    ["C/C/U", "B16", "Terminal-Bench 4.0 via Claude Code", "Max"],
  ],
  "zai-org/GLM-5.3": [
    none,
    none,
    none,
    ["C/B/U", "B15", "Coding work"],
    none,
    ["C/C/U", "B15", "Terminal Bench 2.1 and 3.0"],
  ],
  "Qwen/Qwen3.5-9B": [
    none,
    none,
    none,
    ["C/C/U", "B14", "LiveCodeBench v6 on base weights"],
    ["C/C/U", "B14", "LongBench v2 comprehension"],
    ["C/C/U", "B14", "BFCL-V4 function calls"],
  ],
};

export function isTask(value: unknown): value is Task {
  return tasks.some(task => task === value);
}

const limitations: Record<Task, string> = {
  Chat: "Preference does not establish domain accuracy. Match B12 effort.",
  "Classification / Extraction": "Validate labels and field accuracy separately.",
  Summarization: "Check factual consistency and coverage at target length.",
  "Code Generation": "Validate pass rates with matching language, tools and host.",
  "RAG / Q&A": "Document QA does not validate a retrieval pipeline.",
  "Agentic / Multi-step": "Match harness and tool budget before transferring results.",
};

export function evidenceFor(id: ModelId, task: Task): Evidence;
export function evidenceFor(id: unknown, task: unknown): Evidence | null;
export function evidenceFor(id: unknown, task: unknown): Evidence | null {
  if (!isModelId(id) || !isTask(task)) return null;
  const [cell, refs, scope, setting] = matrix[id][tasks.indexOf(task)];
  const [status, level, grade] = cells[cell];
  const effort = setting === "High" || setting === "Max" || setting === "xHigh" ? setting : null;
  return {
    status, level, grade, scope, setting: setting ?? null,
    references: refs ? refs.split(" ") : [],
    effort: task === "Chat" ? effort : null,
    confidence: level === "D" ? null : level === "C" ? "low" : "medium",
    kind: ({ A: "benchmark", B: "provider-guidance", C: "inference", D: "insufficient" } as const)[level],
    rationale: {
      A: grade ? "B12 rank in the reviewed general-chat band" : "Comparable terminal result only",
      B: "Provider recommends this narrower workload",
      C: "Related task or host evidence requires evaluation",
      D: "No applicable evidence in the reviewed matrix",
    }[level],
    limitation: limitations[task],
  };
}
