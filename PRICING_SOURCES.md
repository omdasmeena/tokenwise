# TokenWise pricing sources

**Tariff review 2026-12-19 UTC** · 22 listings across seven hosts. Compared input, output, caching and batch terms against P32, P7, P11, P34, P24, P26–30 and P35–36. No unit price changes were needed. Public list prices do not establish account access or invoice totals.

## Submission reference

The repository regression uses a fully specified workload. The PDF’s 40k chats and 200k tickets example leaves model IDs and token counts open, so it has no unique dollar total.

100,000 requests × 1,500 input and 500 billable output tokens give 150M input and 50M output. At standard short rates Astra costs 150 × $8 + 50 × $40 = **$3,200/month**. For reviewed general chat at Standard quality, Neon xHigh costs 150 × $3 + 50 × $15 = **$1,200**. The hypothetical Meterline saving applies once to that balance ($240), leaving **$960**, or $2,240 saved monthly (70%, $26,880 annually). No cache or batch savings assumed. Frontier excludes Neon. See [dashboard regression](tests/unit/dashboard.test.ts).

## How to read the tables

Use direct paid text inference in USD per million tokens. P numbers point to the official sources below. Read each row together with its provider rules. Input/output pairs are in that order. Hit means cached input. Write is the full applicable input price for creating a cache entry. Context/output are token limits, keeping provider K and M notation where exact integers were unavailable. Output consumes shared context where applicable.

- **U** means unverified. Never convert it to zero. **NS** means unavailable for that model in the cited support list. A dash in a source price table alone is inconclusive.
- **Derived** means arithmetic from the stated percentage after checking model inclusion. Confirm feature access before quoting. Unlisted modes, regional adjustments, long-context exceptions, separate storage charges and retention guarantees are U unless explicitly resolved below.
- Match the hosting service and API ID first. Prefer its model-specific table over a marketing discount. Check cache and batch guides separately. Exclude taxes, custom contracts, free quotas, tools, media, priority premiums and the hypothetical Meterline discount from standard rates. Count all billable output including reasoning where applicable.

## Catalog version 2026-12-19-r3

22 distinct API models across seven hosts. The five named providers plus Groq account for 19 entries including one preview. Together AI adds three alternatives. Both hosts are allowed by the brief. A production candidate here means a publicly priced general text endpoint without a preview flag. Only Groq's two production entries are explicitly classified here using its Production Models list. This screen does not certify access, stability or quality.

| Provider | Non-preview | Preview | Source |
|---|---:|---:|---|
| OpenAI | 4 | 0 | P1–P6, P31–P32 |
| Anthropic | 4 | 0 | P7–P10 |
| Google | 3 | 0 | P11–P17 |
| Mistral AI | 3 | 0 | P18–P23, P34 |
| DeepSeek | 2 | 0 | P24–P25, P33 |
| Groq | 2 | 1 | P26–P30 |
| Together AI | 3 | 0 | P35–P37 |

Use the parallel [quality matrix](MODEL_TIERS.md) for candidate status. Store host, exact served revision when known, API ID, currency, mode, context band, region, source, observation date and effective interval separately. For every current row the exact tariff start and end are U unless stated. Observation is not an effective date. Do not backdate a current quote or infer revision dates from training cutoffs. Prices are published unless marked derived. Revalidate before use.

## OpenAI · P1–P6, P31–P32

P32 publishes all seven tables below. These are transcribed prices, including combined batch/cache rates. Use the short band through **272,000 input tokens inclusive** and long from **272,001** for the full request. All four have a 1,050,000 context window and 128,000 maximum output. P2 and P3 also cap Astra and Sol input at 922,000 tokens even when total context fits.

- GPT-6.3 Astra — `gpt-6.3-astra`
- GPT-6.2 Sol — `gpt-6.2-sol`
- GPT-6.1 Terra — `gpt-6.1-terra`
- GPT-6 Luna — `gpt-6-luna`

### Standard short

| Model | Input | Output |
|---|---:|---:|
| GPT-6.3 Astra | 8.00 | 40.00 |
| GPT-6.2 Sol | 2.00 | 10.00 |
| GPT-6.1 Terra | 1.00 | 5.00 |
| GPT-6 Luna | 0.10 | 0.50 |

### Standard long

| Model | Input | Output |
|---|---:|---:|
| GPT-6.3 Astra | 16.00 | 60.00 |
| GPT-6.2 Sol | 4.00 | 15.00 |
| GPT-6.1 Terra | 2.00 | 7.50 |
| GPT-6 Luna | 0.20 | 0.75 |

### Batch short

| Model | Input | Output |
|---|---:|---:|
| GPT-6.3 Astra | 4.00 | 20.00 |
| GPT-6.2 Sol | 1.00 | 5.00 |
| GPT-6.1 Terra | 0.50 | 2.50 |
| GPT-6 Luna | 0.05 | 0.25 |

### Batch long

| Model | Input | Output |
|---|---:|---:|
| GPT-6.3 Astra | 8.00 | 30.00 |
| GPT-6.2 Sol | 2.00 | 7.50 |
| GPT-6.1 Terra | 1.00 | 3.75 |
| GPT-6 Luna | 0.10 | 0.375 |

### Cached input

| Model | Standard short | Standard long | Batch short | Batch long |
|---|---:|---:|---:|---:|
| GPT-6.3 Astra | 0.40 | 0.80 | 0.20 | 0.40 |
| GPT-6.2 Sol | 0.10 | 0.20 | 0.05 | 0.10 |
| GPT-6.1 Terra | 0.05 | 0.10 | 0.025 | 0.05 |
| GPT-6 Luna | 0.01 | 0.02 | 0.005 | 0.01 |

### 30-minute cache writes

| Model | Standard short | Standard long | Batch short | Batch long |
|---|---:|---:|---:|---:|
| GPT-6.3 Astra | 10.00 | 20.00 | 5.00 | 10.00 |
| GPT-6.2 Sol | 2.50 | 5.00 | 1.25 | 2.50 |
| GPT-6.1 Terra | 1.25 | 2.50 | 0.625 | 1.25 |
| GPT-6 Luna | 0.125 | 0.25 | 0.0625 | 0.125 |

### 12-hour cache writes

| Model | Standard short | Standard long | Batch short | Batch long |
|---|---:|---:|---:|---:|
| GPT-6.3 Astra | 20.00 | 40.00 | 10.00 | 20.00 |
| GPT-6.2 Sol | 5.00 | 10.00 | 2.50 | 5.00 |
| GPT-6.1 Terra | 2.50 | 5.00 | 1.25 | 2.50 |
| GPT-6 Luna | 0.25 | 0.50 | 0.125 | 0.25 |

**Terra check.** P32 Batch row explicitly lists long writes at 1.25 (30m) and 2.50 (12h), distinct from 0.625 and 1.25 for short batch. Avoid using the Fast table or estimating a multiplier. Terra accepts visual tasks, supports reasoning from none through max with medium default and requires Responses for tool calls. Background completion discounts are beta.

- Minimum prefix 1,024 tokens excluding hidden system content. Default 30 minutes, optional 12-hour retention via Responses. Write buys retention. No separate storage tariff identified. Select the published hit or write column for the exact context and mode. Never halve those again.
- Standard, Fast and Batch for all four. Flex applies to Terra and Luna among these. P1 also describes eligible background windows. Keep them separate. Batch uses a 24-hour window, up to 50,000 requests and 200 MB per input file.
- Regional processing adds 10% where eligible under P1's March 5, 2026 release rule. FedRAMP adds 10%. Astra caps the combined premium at 10%. Verify eligibility and combined treatment for other IDs.

## Anthropic · P7–P10

| Model | Claude API ID | Standard | Hit | Write 5m / 1h | Batch | Context / output |
|---|---|---:|---:|---:|---:|---:|
| Claude Fable 5.2 | claude-fable-5-2 | 8 / 40 | 0.20 | 10 / 16 | 4 / 20 | 1M / 128K |
| Claude Opus 5.5 | claude-opus-5-5 | 4 / 20 | 0.20 | 5 / 8 | 2 / 10 | 1M / 128K |
| Claude Sonnet 5.5 | claude-sonnet-5-5 | 2 / 10 | 0.10 | 2.50 / 4 | 1 / 5 | 1M / 128K |
| Claude Haiku 5.5 up to 100K | claude-haiku-5-5 | 0.10 / 0.50 | 0.01 | 0.125 / 0.20 | 0.05 / 0.25 | 1M / 128K |
| Same Haiku above 100K | claude-haiku-5-5 | 0.50 / 2.50 | 0.05 | 0.625 / 1 | 0.25 / 1.25 | 1M / 128K |

Count every input token including cache reads and writes for Haiku's per-request threshold. The other three retain standard rates to 1M. The direct API minimum is 512 tokens for all four. Default five-minute cache refreshes on use, with an optional one-hour write. No separate storage rate identified. P7 permits batch and cache modifiers together. Apply each once to its eligible category.

Standard Messages and asynchronous Message Batches. Limit 100,000 requests or 256 MB, whichever comes first. Check individual outcomes after completion or 24 hours. Global default, US-only inference multiplies token charges by 1.1. Cloud reseller IDs and rates need separate validation.

## Google Gemini Developer API · P11–P17

| Model | API ID | Standard | Hit | Batch | Batch hit | Context / sync output |
|---|---|---:|---:|---:|---:|---:|
| Gemini 4 Carbon | gemini-4-carbon | 4 / 20 | 0.20 | 2 / 10 | 0.10 | 1,048,576 / 65,536 |
| Gemini 4 Neon | gemini-4-neon | 3 / 15 | 0.15 | 1.50 / 7.50 | 0.075 | 1,048,576 / 65,536 |
| Gemini 4 Hydrogen | gemini-4-hydrogen | 1.50 / 7.50 | 0.075 | 0.75 / 3.75 | 0.0375 | 1,048,576 / 65,536 |

- Combined input and output ceiling. Long decode permits up to 1,048,576 output tokens within that ceiling. No separate long-prompt band identified. Regional pricing U. Do not transfer Vertex AI terms.
- Implicit only, explicit cache NS. Minimum 4,096 tokens. Uncached prefix billed as normal input under current rules, no separate storage fee. Best-effort memory retention up to 24 hours with possible early eviction.
- **Scheduled change** in P16 starting 2027-01-12 for Gemini 4. Writes at 1.25 times the relevant tier input price with default minimum five-minute lifetime. Recheck before activation. Do not apply this future price to December traffic.
- Standard, Batch, Flex and Priority. Batch is asynchronous with a 24-hour target. Batch hit rates are final rates. Account quotas, region and long-decode combinations need checking.

## Mistral AI · P18–P23, P34

| Model | API ID | Standard | Hit | Write / storage | Batch derived | Context / output |
|---|---|---:|---:|---|---:|---|
| Mistral Large 4 | mistral-large-4-0 | 0.70 / 2.10 | 0.07 | U / U | 0.35 / 1.05 | 1M / U |
| Mistral Small 4 | mistral-small-4-0-26-03 | 0.15 / 0.60 | U | U / U | 0.075 / 0.30 | 256K / U |
| Ministral 3 (3B) | ministral-3-3b-25-12 | 0.10 / 0.10 | U | U / U | 0.05 / 0.05 | 256K / U |

P34 confirms both missing cached rates in P18. P19–P21 list batching. P23 describes asynchronous jobs with a 50% reduction. Derived estimates require confirmation against the chosen endpoint and batch tariff. Use matching job model and endpoint. Deadline U. Standard USD table used, EUR also listed. Regional eligibility and long-context bands U.

P22 describes shared prefixes and a cache key that improves reuse probability. Minimum and expiration U. Only Large has a numeric cached price in P18 among these three. Do not apply the general cache percentage to the two dashes. Separate output caps remain U even when context is known.

## DeepSeek · P24–P25, P33

**Coverage gap.** P24 still lists only two distinct direct models. No separate middle model verified. P33 dates the peak policy to 2026-08-16 16:00 UTC and records a later Flash price revision on September 10. Do not apply the original August rates to the current Flash revision.

For unknown distribution, price the same volume twice. With uncached input I, cached hits H and output O measured in millions, Pro spans 0.66I + 0.022H + 1.98O through 1.32I + 0.044H + 3.96O USD. Flash spans 0.15I + 0.003H + 0.60O through 0.30I + 0.006H + 1.20O. Show both bounds. Use matched time scenarios for savings, never an assumed midpoint.

| Served revision | API ID | Standard off-peak | Hit off-peak | Standard peak | Hit peak | Batch | Context / output |
|---|---|---:|---:|---:|---:|---|---|
| DeepSeek-V4-Pro-0813 | deepseek-v4-pro | 0.66 / 1.98 | 0.022 | 1.32 / 3.96 | 0.044 | U / U | 1M / 384K |
| DeepSeek-V4.1-Flash-1214 | deepseek-flash | 0.15 / 0.60 | 0.003 | 0.30 / 1.20 | 0.006 | U / U | 1M / 384K |

- Peak windows Monday through Friday 01:00–04:00 and 06:00–10:00 UTC except Chinese public holidays. All other times off-peak. Use traffic by window or show a range. Geographic adjustments and additional context bands U.
- Both support thinking (default) and non-thinking. Automatic disk caching needs a full match to a persisted prefix unit. Eviction generally takes hours to days. Minimum, separate write/storage charges, batch availability and restrictions U. Price misses as standard inputs.
- Legacy Flash aliases resolve to the same model. Mistral's hosted Flash 1017 listing is a different revision and seller.

## Groq hosted open weights · P26–P30

| Model | API ID | Standard | Hit | Batch derived | Context / output | Status |
|---|---|---:|---:|---:|---:|---|
| GPT OSS 120B | openai/gpt-oss-120b | 0.33 / 0.71 | 0.17 | 0.165 / 0.355 | 131,072 / 65,536 | Production |
| GPT OSS 20B | openai/gpt-oss-20b | 0.17 / 0.36 | 0.09 | 0.085 / 0.18 | 131,072 / 65,536 | Production |
| Qwen3.8-27B | qwen/qwen3.8-27b | 0.80 / 4 | NS | NS | 131,072 / 16,384 | Preview only |

Synchronous inference for all. P29 and P30 list both GPT OSS IDs and omit Qwen. Cache expires after two idle hours with no additional write/storage fee. Minimum U. Asynchronous batch windows span 24 hours to seven days. Batch pricing overrides cache pricing. Regional and long-context variations U.

**Precision discrepancy.** P29's 50% calculation yields 0.165 and 0.085 for cache hits. P27–P28 display 0.17 and 0.09. Keep the displayed model prices for estimates and verify invoice precision. P30's separate 50% batch rule yields the unrounded derived amounts shown. Ignore older IDs on feature lists unless also present in P26.

P26 offers no third production general text model. Audio models and preview safety classifiers cannot fill this gap. P29 and P30 were rechecked independently of P26. Only the intersection qualifies for a discounted mode.

## Together AI · P35–P37

Separate hosted open-weight alternative. The serverless chat list shows these three without preview labels. Verify commercial terms, account availability and output ceilings before deployment. Weight and evaluation sources B14–B16 are in the quality register.

| Model | API ID | Standard | Hit | Batch if accepted | Context / output |
|---|---|---:|---:|---:|---|
| Kimi K3.1 Pro | moonshotai/Kimi-K3.1-Pro | 2 / 10 | 0.20 | 2 / 10 | 1,048,576 / U |
| GLM-5.3 | zai-org/GLM-5.3 | 1.26 / 3.96 | 0.234 | 1.26 / 3.96 | 1,048,575 / U |
| Qwen3.5 9B | Qwen/Qwen3.5-9B | 0.17 / 0.25 | NS | 0.17 / 0.25 | 262,144 / U |

P36 applies standard rates to unlisted batch discounts. Batch pairs repeat the published standard prices by rule. Per-ID asynchronous acceptance U. Never claim batch savings here. P37 allows automatic best-effort prefix pricing only for numeric cached entries, with variable eviction and no configurable TTL. Minimum, write/storage tariffs and combined modes U. US-only service adds 25% for eligible IDs. Eligibility per row and long-context exceptions U.

## Estimator safeguards

1. Partition traffic by provider, revision, region, time, context and processing mode. Averages can cross thresholds incorrectly. Request a breakdown or show uncertainty.
2. Allocate each input token once to ordinary input, write or read. Bill output once. For combined modes use an explicit joint tariff or documented composition only. Otherwise compare mutually exclusive plans. A repeated prefix percentage alone cannot establish hits.
3. Reprice the complete plan after each change. Sum only incremental savings. Keep the assumed 20% Meterline scenario separate. Block any strategy with unknown required costs or eligibility.
4. Recheck aliases, dates, region, account restrictions and billable reasoning before release. This snapshot alone cannot guarantee the intake spending ceiling. Preserve the atomic reservation and fail closed for uncertain maximum charges.

## Official source register

The register retains the December 15 research links. The December 19 review uses the tariff sources above and linked model and processing guides. P32 and P34 supply the readable tables for P1 and P18 respectively.

**OpenAI**  [P1 pricing](https://developers.openai.com/api/docs/pricing) · [P2 gpt-6.3-astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) · [P3 gpt-6.2-sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) · [P4 gpt-6-luna](https://developers.openai.com/api/docs/models/gpt-6-luna) · [P5 prompt-caching](https://developers.openai.com/api/docs/guides/prompt-caching) · [P6 batch](https://developers.openai.com/api/docs/guides/batch)

**Anthropic**  [P7 pricing](https://platform.claude.com/docs/en/about-claude/pricing) · [P8 overview](https://platform.claude.com/docs/en/about-claude/models/overview) · [P9 prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) · [P10 batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

**Google**  [P11 pricing](https://aistudio.google.com/docs/pricing) · [P12 models](https://aistudio.google.com/docs/models) · [P13 gemini-4-carbon](https://aistudio.google.com/docs/models/gemini-4-carbon) · [P14 gemini-4-neon](https://aistudio.google.com/docs/models/gemini-4-neon) · [P15 gemini-4-hydrogen](https://aistudio.google.com/docs/models/gemini-4-hydrogen) · [P16 caching](https://aistudio.google.com/docs/caching) · [P17 batch-api](https://aistudio.google.com/docs/batch-api)

**Mistral**  [P18 pricing](https://docs.mistral.ai/inference/pricing) · [P19 mistral-large-4-0](https://docs.mistral.ai/models/mistral-large-4-0) · [P20 mistral-small-4-0-26-03](https://docs.mistral.ai/models/mistral-small-4-0-26-03) · [P21 ministral-3-3b-25-12](https://docs.mistral.ai/models/ministral-3-3b-25-12) · [P22 prompt-caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) · [P23 batch](https://docs.mistral.ai/inference/batch-processing)

**DeepSeek**  [P24 pricing](https://api-docs.deepseek.com/quick_start/pricing/) · [P25 kv_cache](https://api-docs.deepseek.com/guides/kv_cache/)

**Groq**  [P26 models](https://console.groq.com/docs/models) · [P27 gpt-oss-120b](https://console.groq.com/docs/model/openai/gpt-oss-120b) · [P28 gpt-oss-20b](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [P29 prompt-caching](https://console.groq.com/docs/prompt-caching) · [P30 batch](https://console.groq.com/docs/batch)

**Revision sources**  [P31 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) · [P32 OpenAI complete tariff](https://developers.openai.com/api/docs/pricing.md) · [P33 DeepSeek changes](https://api-docs.deepseek.com/updates/) · [P34 Mistral tariff](https://docs.mistral.ai/llms/inference/pricing/llms.txt) · [P35 Together AI serverless](https://docs.together.ai/docs/serverless/models) · [P36 Together AI batch](https://docs.together.ai/docs/inference/batch/overview) · [P37 Together AI caching and geography](https://docs.together.ai/docs/serverless/overview)

## Engine rate index

Transcribed from the versioned registry. Dates record the tariff comparison for each band. An unavailable price stays unavailable. USD per million tokens. Derived rates and estimates are labeled. Unverified and unsupported fields have no numerical price. See the preceding tables for conditions.

## OpenAI

- GPT-6.3 Astra (standard, up to 272000): input $8.00 / output $40.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $10.00, 12h $20.00 / read $0.40 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.3 Astra (standard, from 272001): input $16.00 / output $60.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $20.00, 12h $40.00 / read $0.80 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.3 Astra (batch, up to 272000): input $4.00 / output $20.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $5.00, 12h $10.00 / read $0.20 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.3 Astra (batch, from 272001): input $8.00 / output $30.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $10.00, 12h $20.00 / read $0.40 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.3-astra> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.2 Sol (standard, up to 272000): input $2.00 / output $10.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $2.50, 12h $5.00 / read $0.10 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.2 Sol (standard, from 272001): input $4.00 / output $15.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $5.00, 12h $10.00 / read $0.20 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.2 Sol (batch, up to 272000): input $1.00 / output $5.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $1.25, 12h $2.50 / read $0.05 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.2 Sol (batch, from 272001): input $2.00 / output $7.50 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $2.50, 12h $5.00 / read $0.10 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6.2-sol> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.1 Terra (standard, up to 272000): input $1.00 / output $5.00 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $1.25, 12h $2.50 / read $0.05 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.1 Terra (standard, from 272001): input $2.00 / output $7.50 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $2.50, 12h $5.00 / read $0.10 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.1 Terra (batch, up to 272000): input $0.50 / output $2.50 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $0.625, 12h $1.25 / read $0.025 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6.1 Terra (batch, from 272001): input $1.00 / output $3.75 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $1.25, 12h $2.50 / read $0.05 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/models/gpt-6.1-terra> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6 Luna (standard, up to 272000): input $0.10 / output $0.50 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $0.125, 12h $0.25 / read $0.01 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6 Luna (standard, from 272001): input $0.20 / output $0.75 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $0.25, 12h $0.50 / read $0.02 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6 Luna (batch, up to 272000): input $0.05 / output $0.25 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $0.0625, 12h $0.125 / read $0.005 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
- GPT-6 Luna (batch, from 272001): input $0.10 / output $0.375 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19
  - Prompt caching: write 30m $0.125, 12h $0.25 / read $0.01 per 1M tokens -- <https://developers.openai.com/api/docs/pricing> <https://developers.openai.com/api/docs/models/gpt-6-luna> <https://developers.openai.com/api/docs/guides/prompt-caching> <https://developers.openai.com/api/docs/guides/batch> <https://developers.openai.com/api/docs/pricing.md> -- checked 2026-12-19

## Anthropic

- Claude Fable 5.2 (standard): input $8 / output $40 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $10, 1h $16 / read $0.20 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Fable 5.2 (batch): input $4 / output $20 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $5 (derived, documented), 1h $8 (derived, documented) / read $0.1 (derived, documented) per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Opus 5.5 (standard): input $4 / output $20 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $5, 1h $8 / read $0.20 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Opus 5.5 (batch): input $2 / output $10 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $2.5 (derived, documented), 1h $4 (derived, documented) / read $0.1 (derived, documented) per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Sonnet 5.5 (standard): input $2 / output $10 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $2.50, 1h $4 / read $0.10 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Sonnet 5.5 (batch): input $1 / output $5 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $1.25 (derived, documented), 1h $2 (derived, documented) / read $0.05 (derived, documented) per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Haiku 5.5 (standard, up to 100000): input $0.10 / output $0.50 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $0.125, 1h $0.20 / read $0.01 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Haiku 5.5 (batch, up to 100000): input $0.05 / output $0.25 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $0.0625 (derived, documented), 1h $0.1 (derived, documented) / read $0.005 (derived, documented) per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Haiku 5.5 (standard, from 100001): input $0.50 / output $2.50 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $0.625, 1h $1 / read $0.05 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
- Claude Haiku 5.5 (batch, from 100001): input $0.25 / output $1.25 per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19
  - Prompt caching: write 5m $0.3125 (derived, documented), 1h $0.5 (derived, documented) / read $0.025 (derived, documented) per 1M tokens -- <https://platform.claude.com/docs/en/about-claude/pricing> <https://platform.claude.com/docs/en/about-claude/models/overview> <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> <https://platform.claude.com/docs/en/build-with-claude/batch-processing> -- checked 2026-12-19

## Google

- Gemini 4 Carbon (standard): input $4 / output $20 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-carbon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.20 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-carbon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
- Gemini 4 Carbon (batch): input $2 / output $10 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-carbon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.10 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-carbon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
- Gemini 4 Neon (standard): input $3 / output $15 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-neon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.15 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-neon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
- Gemini 4 Neon (batch): input $1.50 / output $7.50 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-neon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.075 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-neon> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
- Gemini 4 Hydrogen (standard): input $1.50 / output $7.50 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-hydrogen> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.075 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-hydrogen> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
- Gemini 4 Hydrogen (batch): input $0.75 / output $3.75 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-hydrogen> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19
  - Prompt caching: write ordinary input for implicit caching / read $0.0375 per 1M tokens -- <https://aistudio.google.com/docs/pricing> <https://aistudio.google.com/docs/models> <https://aistudio.google.com/docs/models/gemini-4-hydrogen> <https://aistudio.google.com/docs/caching> <https://aistudio.google.com/docs/batch-api> -- checked 2026-12-19

## Mistral AI

- Mistral Large 4 (standard): input $0.70 / output $2.10 per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-large-4-0> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.07 per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-large-4-0> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
- Mistral Large 4 (batch): input $0.35 (derived, estimate) / output $1.05 (derived, estimate) per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-large-4-0> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-large-4-0> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
- Mistral Small 4 (standard): input $0.15 / output $0.60 per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-small-4-0-26-03> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-small-4-0-26-03> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
- Mistral Small 4 (batch): input $0.075 (derived, estimate) / output $0.30 (derived, estimate) per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-small-4-0-26-03> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/mistral-small-4-0-26-03> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
- Ministral 3 (3B) (standard): input $0.10 / output $0.10 per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/ministral-3-3b-25-12> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/ministral-3-3b-25-12> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
- Ministral 3 (3B) (batch): input $0.05 (derived, estimate) / output $0.05 (derived, estimate) per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/ministral-3-3b-25-12> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.mistral.ai/inference/pricing> <https://docs.mistral.ai/models/ministral-3-3b-25-12> <https://docs.mistral.ai/inference/conversations/advanced/prompt-caching> <https://docs.mistral.ai/inference/batch-processing> <https://docs.mistral.ai/llms/inference/pricing/llms.txt> -- checked 2026-12-19

## DeepSeek

- DeepSeek-V4-Pro-0813 (standard, off-peak): input $0.66 / output $1.98 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.022 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
- DeepSeek-V4-Pro-0813 (standard, peak): input $1.32 / output $3.96 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.044 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
- DeepSeek-V4-Pro-0813 (batch): input unverified / output unverified per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
- DeepSeek-V4.1-Flash-1214 (standard, off-peak): input $0.15 / output $0.60 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.003 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
- DeepSeek-V4.1-Flash-1214 (standard, peak): input $0.30 / output $1.20 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.006 per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
- DeepSeek-V4.1-Flash-1214 (batch): input unverified / output unverified per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://api-docs.deepseek.com/quick_start/pricing/> <https://api-docs.deepseek.com/guides/kv_cache/> <https://api-docs.deepseek.com/updates/> -- checked 2026-12-19

## Groq

- GPT OSS 120B (standard): input $0.33 / output $0.71 per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-120b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read $0.17 per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-120b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
- GPT OSS 120B (batch): input $0.165 (derived, documented) / output $0.355 (derived, documented) per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-120b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read unsupported per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-120b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
- GPT OSS 20B (standard): input $0.17 / output $0.36 per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-20b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read $0.09 per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-20b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
- GPT OSS 20B (batch): input $0.085 (derived, documented) / output $0.18 (derived, documented) per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-20b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read unsupported per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/model/openai/gpt-oss-20b> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
- Qwen3.8-27B (standard): input $0.80 / output $4 per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read unsupported per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
- Qwen3.8-27B (batch): input unsupported / output unsupported per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19
  - Prompt caching: write ordinary input / read unsupported per 1M tokens -- <https://console.groq.com/docs/models> <https://console.groq.com/docs/prompt-caching> <https://console.groq.com/docs/batch> -- checked 2026-12-19

## Together AI

- Kimi K3.1 Pro (standard): input $2 / output $10 per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.20 per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
- Kimi K3.1 Pro (batch): input $2 (derived, documented) / output $10 (derived, documented) per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
- GLM-5.3 (standard): input $1.26 / output $3.96 per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read $0.234 per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
- GLM-5.3 (batch): input $1.26 (derived, documented) / output $3.96 (derived, documented) per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
- Qwen3.5 9B (standard): input $0.17 / output $0.25 per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read unsupported per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
- Qwen3.5 9B (batch): input $0.17 (derived, documented) / output $0.25 (derived, documented) per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
  - Prompt caching: write unverified / read unverified per 1M tokens -- <https://docs.together.ai/docs/serverless/models> <https://docs.together.ai/docs/inference/batch/overview> <https://docs.together.ai/docs/serverless/overview> -- checked 2026-12-19
