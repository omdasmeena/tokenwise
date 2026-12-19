# TokenWise model selection and task evidence

**Evidence review 2026-12-19 UTC.** Catalog 2026-12-19-r3. Advisory research labels only. No live inference or private evaluation was performed. See [pricing and model documentation](PRICING_SOURCES.md) for exact revision mappings, commercial limitations and P references.

## Selection

Choose general text endpoints across a range of capabilities and costs. Within each catalog, flagship, middle and economy describe sampling roles. They do not predict quality. Exclude audio-only, moderation-only, private-quote endpoints and duplicate aliases. Availability means publicly listed on the research date. A preview may be studied but cannot be recommended for production.

- **OpenAI** (P1–P4) selects Astra, Sol, Terra and Luna across the current GPT-6 family.
- **Anthropic** (P7–P8) includes Opus as an additional premium comparison alongside Fable, Sonnet and Haiku.
- **Google** (P11–P15) uses Carbon, Neon and Hydrogen in the Gemini 4 text family. Hydrogen represents the economy slot. This selection does not establish a provider-wide smallest model across other families. Exclude deprecated Argon.
- **Mistral AI** (P18–P21) samples Large, Small and the 3B Ministral. Small is a relative middle choice for this sample.
- **DeepSeek** (P24) lists two distinct direct models. Flash aliases cannot fill a third slot.
- **Groq** (P26–P28) offers two production GPT OSS sizes in this sample. The third open-weight model, Qwen, is a preview with no assigned middle role. The 120B model is the larger production option, without a claim of universal superiority.
- **Together AI** (P35–P37) is a separate alternative for three non-preview open-weight endpoints. It cannot fill slots under Groq or DeepSeek. The brief lists Together and Groq as examples of acceptable hosted open-weight providers.

The 19 original-provider listings include 18 non-preview candidates. Together AI brings the research set to 22. See the pricing register for availability criteria. The only preview here is Groq Qwen3.8. DeepSeek Pro and Flash map to DeepSeek-V4-Pro-0813 and DeepSeek-V4.1-Flash-1214 respectively. Treat other IDs as listed endpoints without assuming immutable backing revisions.

## Evidence and task matrix

Each cell reads **status / evidence / grade**. Evidence records the reason for considering a task. Confidence describes how well that reason transfers to this workload. Grade expresses a proposed quality floor.

| Evidence | Meaning | Confidence for this review |
|---|---|---|
| A | Direct quantitative result within a comparable benchmark subset | Medium for that measured subset only |
| B | Provider explicitly recommends the task or narrow subtype | Medium for suitability, no measured equivalence |
| C | Indirect evaluation or engineering inference | Low, requires a targeted test |
| D | Insufficient relevant support | No confidence assigned |

**Q** Qualified for the stated reference scenario. **C** Conditional candidate for evaluation only. **I** Ineligible. **F** Frontier, **St** Standard, **M** Minimum acceptable and **U** unverified grade. Neither evidence level nor cost determines grade.

Columns follow the assignment order. Chat, Classification / Extraction, Summarization, Code Generation, RAG / Q&A and Agentic / Multi-step. A subtype applies only where the notes below match. A broad task selection alone cannot establish that match.

| Provider | API model ID | Role | Chat | Class/extract | Summary | Code | RAG/QA | Agent | Sources |
|---|---|---|---|---|---|---|---|---|---|
| OpenAI | gpt-6.3-astra | Flagship | Q/A/F | I/D/U | I/D/U | C/B/U | I/D/U | C/B/U | B12, G1, B4–5 |
| OpenAI | gpt-6.2-sol | Middle | I/D/U | I/D/U | I/D/U | C/B/U | I/D/U | C/B/U | G1, B9 |
| OpenAI | gpt-6.1-terra | Middle | I/D/U | I/D/U | C/B/U | C/B/U | I/D/U | C/B/U | G1, P31 |
| OpenAI | gpt-6-luna | Economy | I/D/U | C/B/U | I/D/U | C/C/U | I/D/U | C/B/U | G1, B13 |
| Anthropic | claude-fable-5-2 | Flagship | Q/A/St | I/D/U | I/D/U | I/D/U | I/D/U | C/A/U | B12, B4 |
| Anthropic | claude-opus-5-5 | Premium | Q/A/St | I/D/U | I/D/U | C/B/U | I/D/U | C/A/U | B12, B4, P7 |
| Anthropic | claude-sonnet-5-5 | Middle | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | C/A/U | B2, B13 |
| Anthropic | claude-haiku-5-5 | Economy | I/D/U | C/B/U | C/B/U | I/D/U | I/D/U | C/C/U | G2, B13 |
| Google | gemini-4-carbon | Flagship | Q/A/F | I/D/U | I/D/U | C/B/U | I/D/U | C/B/U | B12, P13 |
| Google | gemini-4-neon | Middle | Q/A/St | I/D/U | I/D/U | C/B/U | I/D/U | C/A/U | B12, P14, B4 |
| Google | gemini-4-hydrogen | Economy | I/D/U | I/D/U | I/D/U | C/B/U | I/D/U | C/B/U | P15 |
| Mistral AI | mistral-large-4-0 | Flagship | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | C/C/U | B7 |
| Mistral AI | mistral-small-4-0-26-03 | Middle | I/D/U | I/D/U | I/D/U | I/D/U | I/D/U | I/D/U | B11 |
| Mistral AI | ministral-3-3b-25-12 | Economy | I/D/U | I/D/U | I/D/U | I/D/U | I/D/U | I/D/U | B10 |
| DeepSeek | deepseek-v4-pro | Flagship | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | C/C/U | B6 |
| DeepSeek | deepseek-flash | Economy | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | C/A/U | B9 |
| Groq | openai/gpt-oss-120b | Larger production | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | I/D/U | B1, B14 |
| Groq | openai/gpt-oss-20b | Economy | I/D/U | I/D/U | I/D/U | C/C/U | I/D/U | I/D/U | B1, B14 |
| Groq | qwen/qwen3.8-27b | Preview | I/D/U | I/D/U | I/D/U | I/C/U | I/D/U | I/C/U | B8, P26 |
| Together AI | moonshotai/Kimi-K3.1-Pro | Premium | I/D/U | I/D/U | I/D/U | C/C/U | C/C/U | C/C/U | B16 |
| Together AI | zai-org/GLM-5.3 | Middle | I/D/U | I/D/U | I/D/U | C/B/U | I/D/U | C/C/U | B15 |
| Together AI | Qwen/Qwen3.5-9B | Economy | I/D/U | I/D/U | I/D/U | C/C/U | C/C/U | C/C/U | B14 |

### Coverage and scope

132 cells = **5 qualified, 40 conditional, 87 ineligible**. All 87 ineligible cells have unverified grades, including six preview exclusions. Another 40 conditional cells have unverified grades, making **127 unverified grades** overall. The five qualified cells belong to Chat. No other category has a qualified destination. Counts describe candidate models before removing the current model or applying user constraints.

The reference case is general conversational preference, using the exact B12 effort, default geography and standard text pricing within verified limits. Exclude tools, discounts and unknown billing modes. Charge all billable reasoning output. If the selected setting cannot be matched to the endpoint, demote to conditional for evaluation. Block the quote if its required price is unknown.

### Grade decisions

The following rank bands are TokenWise review assumptions for B12 only. Ranks 1–3 support Frontier, 4–10 Standard and 11–15 Minimum acceptable in this snapshot. Lower ranks or missing data receive no grade. These thresholds do not establish statistical differences. All five grade decisions have **medium** evidence confidence and apply only to the benchmark's general text preference scope.

| Model and setting | Rationale and pricing | Limitation |
|---|---|---|
| GPT-6.3 Astra Max | B12 rank 1, Frontier, P2/P32 | Requires Max effort and counting all reasoning tokens. |
| Gemini 4 Carbon High | B12 rank 2, Frontier, P11/P13 | Overall preference cannot verify a domain-specific support bot. |
| Gemini 4 Neon xHigh | B12 rank 4, Standard, P11/P14 | Lower effort may change results and cost. |
| Claude Opus 5.5 High | B12 rank 8, Standard, P7/P8 | Does not demonstrate parity with the top three. |
| Claude Fable 5.2 Max | B12 rank 6, Standard, P7/P8 | Max effort and a historic snapshot limit transfer. |

Earlier terminal-only grades are withdrawn. A comparable command-line benchmark is useful for evaluation candidates, but cannot qualify a general agent. No Minimum acceptable grade is implied by price or absence of evidence.

## Evidence register

Sources B1–B11 and B13 retain the original December 15 observations. B3 exposed no usable scores. B14–B16 and G1–G2 extend the review. Unknown settings remain unresolved.

### Provider guidance and additional task evidence

- [G1 · OpenAI Model selection](https://developers.openai.com/api/docs/guides/model-selection) combines benchmarks and task reviews into estimated fit. Its software engineering ordering is Astra, Sol, Terra, Luna. This is ordinal guidance without per-task scores. Astra Medium fits application changes and repeated testing. Sol Medium fits feature work and extra high fits multistep revisions. Terra Medium fits targeted fixes and screen navigation. The guide also recommends Terra for concise summaries. Luna Low fits predictable field extraction and routine triage. Extra high covers bounded cross-app follow-up. Luna file edits are only indirect evidence for code generation. None proves general chat or grounded QA equivalence.
- [G2 · Claude Haiku 5.5 overview](https://platform.claude.com/docs/en/models/haiku-5-5/overview) identifies classification, extraction and delegation to subagents. Use B13 for summary guidance. A subagent role only indirectly supports full workflows. P7 supports Opus for prolonged coding. P13–P15 support Gemini coding, with explicit agent positioning for Carbon and Hydrogen.
- [B14 · Qwen3.5-9B card](https://huggingface.co/Qwen/Qwen3.5-9B). In GPT OSS 120B, GPT OSS 20B and Qwen3.5 9B order, LiveCodeBench v6 gives 82.7, 74.6 and 65.6. Qwen also records LongBench v2 at 55.2 and BFCL-V4 at 66.1. These motivate hosted code trials, long-document QA and function-call trials respectively. Quantization, effort and hosted parity remain unresolved. Long-context comprehension alone does not validate retrieval.
- [B15 · GLM-5.3 card](https://huggingface.co/zai-org/GLM-5.3). Provider coding guidance and Terminal Bench 2.1 at 88.2 and 3.0 at 28.3 support coding and agent trials. Different versions and unknown serverless settings preclude a grade.
- [B16 · Kimi K3.1 Pro card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro). Terminal-Bench 4.0 at 65.7 and OfficeQA Pro v2 at 64.4 used Claude Code, with stated model defaults of max effort, temperature 1 and top-p 0.95. The QA corpus consisted of PDF page images. This motivates document QA trials only. A text retrieval pipeline and Together AI serving settings still need evaluation.

For code cells based on B2, B6–B9 or B16, repository or terminal performance is an indirect signal for standalone code. Agent evidence A applies to the same-version comparisons inside the cited tables only. For Groq's preview, B8 supplies indirect evidence but production eligibility fails. No transfer between different revisions or hosts is presumed.

### Comparable subsets and independent checks

- [B12 · Text Arena](https://arena.ai/leaderboard/chat/text?styleControl=off). December 17, 2026 snapshot, 431 models and 9,505,901 votes, style control off. The effort-specific ranks above measure overall preference. Neon moves from third to fourth and no longer clears the Frontier threshold.
- [B4 · OpenAI Astra release](https://openai.com/index/introducing-gpt-6-3-astra/). In column order Astra, Opus 5.5, Fable 5.2 and Neon, Terminal-Bench 4.1 reported 67.3%, 65.8%, 65.8% and 61.2%. FrontierCode-AA 2.0 reported 48.4%, 46.9%, 48.8% and 44.4%. Use the first table only. Exact effort matching across providers remains U. The small gaps do not establish statistical significance.
- [B5 · Artificial Analysis](https://artificialanalysis.ai/evaluations/terminalbench-4-1). Independent Terminal-Bench 4.1 leaderboard showed Astra Xhigh 66.7% and Max 66.2%. These differ from B4 yet fall in the same proposed band. Preserve run settings separately. Do not average them.
- [B3 · Terminal-Bench 2.0](https://www.tbench.ai/leaderboard/terminal-bench/2.0). The accessible leaderboard rendered blank result rows. No score extracted. Version 2.0 is outside the comparison above.

### Additional measured evidence

| Source | Recorded results and settings | Limits |
|---|---|---|
| [B1 · OpenAI open models](https://openai.com/open-models/) | GPT OSS 120B / 20B respectively scored 90.0 / 85.3 on MMLU and 80.1 / 71.5 on GPQA Diamond. | Effort and serving configuration unresolved. Knowledge tests do not verify Groq serving or retrieval quality. |
| [B2 · Anthropic Sonnet](https://www.anthropic.com/claude-sonnet-5-5) | Sonnet 5.5 scored 70.6% on Terminal-Bench 4.0 and 46.2% on FrontierCode 1.1 Main at Max. | Keep versions separate from B4. |
| [B6 · DeepSeek Pro card](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813) | Pro 0813 scored 87.9 on Terminal Bench 2.1 and 62.7 on DeepSWE. Public code-agent runs used minimal DeepSeek Harness, max reasoning, temperature 1.0 and top-p 0.95. | Older task versions. Do not transfer scores to Flash. |
| [B7 · Mistral Large card](https://huggingface.co/mistralai/Mistral-Large-4-1T-A52B) | Large 4 reports 48% on Artificial Analysis Coding Agent Index and 26 on Intelligence Index v5. | Aggregate results quoted by the provider. No equivalent standalone code-generation score. |
| [B8 · Qwen card](https://huggingface.co/Qwen/Qwen3.8-27B) | Qwen3.8-27B reports 73.0 on Terminal Bench 2.1 with Terminus and 61.7 on revised SWE-bench Pro with Claude Code, temperature 1.0, top-p 0.95, 256K context. | Revised tasks and longer context than the Groq deployment. No direct transfer. |
| [B9 · DeepSeek Flash card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214) | Flash 1214 reports Terminal-Bench 4.1 at 61.1 versus Sol 61.5 and Opus 66.4. Flash coding agents used Claude Code. OSWorld 2.1 scored 83.3 on the marked offline subset of 82 tasks. | Different publisher and harness from B4. Comparator settings uncertain. |
| [B10 · Ministral card](https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512) | 3B Instruct table reports Arena Hard 0.305 and WildBench 56.8. The separate reasoning table gives LiveCodeBench 0.548. | Preserve original scales. Reasoning variant and hosted endpoint equivalence unverified. |
| [B11 · Mistral Small card](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603) | Small 4 evaluation panel displays GPQA Diamond 71.2 with an asterisk. | Footnote, inference settings and API parity unresolved. Low evidentiary weight. |
| [B13 · Anthropic Haiku](https://www.anthropic.com/claude-haiku-5-5) | Terminal-Bench 4.0 lists Haiku 5.5 at 39.2%, GPT-6 Luna at 16.4% and Sonnet 5.5 at 70.6%. Haiku scored 72.4% on OSWorld 2.1 offline and 45.9% without tools versus 57.4% with tools on Humanity's Last Exam. | Tool settings materially affect results. Do not compare version 4.0 directly with 4.1. |

## Task suitability and evidence still needed

Provider positioning below identifies candidates to test. It cannot qualify a model on its own.

| Task | Current signal | Required validation before deployment |
|---|---|---|
| Chat | B12 preference data and B10 instruction results use different scales. | Blind multi-turn preferences, instruction adherence and error rates at the selected effort and language. |
| Classification / Extraction | Anthropic suggests Haiku for both (P7, B13). | Same labeled examples, class distribution, macro-F1, field exact match and schema validity. Score classification and extraction separately. |
| Summarization | B13 recommends Haiku for summaries. | Compare factual consistency, coverage and length adherence on common short and long documents. |
| Code Generation | G1 and P13–P15 describe coding capabilities. B8 and B10 measure different settings. | Same language mix, isolated unit tests, pass@1, tool policy and token budget. Agentic repository edits cannot substitute for standalone generation. |
| RAG / Q&A | B14 and B16 inform document QA. B1 and B11 measure knowledge without controlled retrieval. | Freeze corpus, retriever, top-k and prompt. Compare answer correctness, citation support and abstention on missing evidence. |
| Agentic / Multi-step | B4 covers terminal coding. B9 and B13 add computer-use evidence. | Match tools, permissions, retry limits, task set, time and reasoning budgets. Verify end-to-end success separately for non-coding agents. |

## Recommendation restrictions

Map Frontier to grade 3, Standard to 2 and Minimum acceptable to 1. **Must stay frontier** permits 3 only. **Good enough is fine** permits 2 or 3. **Cheapest that works** permits 1–3. Require approved task evidence and pricing eligibility before ranking by computed cost.

### Advisory behavior

1. **Qualified** requires a relevant graded evaluation, a matching setting, verified required rates and a passing quality floor. Show estimated savings only. A benchmark measures performance in its own setting. It cannot guarantee the user's outcome.
2. **Conditional candidate** requires a credible task signal and a priceable scenario. Show separately as “Potential savings if your evaluation passes”. Keep the selected quality floor visible and require workload-specific comparison against the baseline. Never count these savings in the qualified total or imply that U passes any floor.
3. **Ineligible** includes previews, absent task evidence, failed grades, unsupported required capabilities or unresolved required rates. Missing optional discount eligibility disables that optimization. A known lower grade cannot re-enter as conditional for a stricter floor.
4. Remove the baseline from alternatives. Rank qualifying plans by deterministic total cost with stable ID ties. Show up to three qualified alternatives. If fewer qualify, separate conditional trials or explain the gap. Preserve the baseline and eligible same-model optimizations when no replacement qualifies.
5. For routing, show each destination's host, revision, segment, task evidence, grade, confidence, mode and price source. Disclose the [architecture's editable easy-share assumption](ARCHITECTURE.md), require review and conserve requests. Both legs must independently meet the unchanged floor. Any conditional leg makes the entire scenario conditional. Any ineligible leg blocks it.
6. Validate with representative held-out examples, identical inputs and task-specific metrics above. Set acceptance criteria before evaluating. Recheck regressions, latency and actual token counts. Record results separately from published scores. Reassess on model, price, host, effort or benchmark changes.

Follow the pricing register for time bands, prefix eligibility and disjoint billing. Apply joint rates once, report incremental deltas and keep the assumed 20% Meterline discount separate. This policy supports an advisory MVP with limited qualified coverage. It does not establish universal replacements or authorize automated switching.
