# TokenWise — LLM Cost Optimizer

Spend less on AI. Build more.

## Overview

TokenWise is a free web application that helps developers,
founders, and engineering teams analyze and reduce their
LLM API expenses through intelligent, data-driven recommendations.

## Planned Features

- Multi-provider workload configuration
- Plain-English AI-powered workload intake
- Deterministic cost optimization engine
- Task-specific model recommendations
- Prompt caching and batch pricing optimization
- Interactive savings dashboard
- Lead capture and transactional emails
- Shareable public reports

## Technology Stack

- Frontend: Next.js, React, TypeScript
- Styling: Tailwind CSS, shadcn/ui
- Backend: Next.js API Routes
- Database: Supabase PostgreSQL
- AI Integration: Gemini API
- Validation: Zod
- Charts: Recharts
- Email: Resend
- Testing: Vitest
- CI/CD: GitHub Actions
- Deployment: Vercel

## Project Status

Under active development.

## Estimating without AI

Open **Manual input**, select a provider and model, enter usage and choose **Calculate baseline cost**. The estimator runs locally without Gemini credentials, AI admission services or requests to the intake API.

**Use manual input** returns to existing drafts after an extraction failure. Switching modes cancels pending extraction and retains the description and any edited review in page memory. Returning to a review requires fresh confirmation. Only imported workload fields join local draft storage. Reloading clears the in-memory AI session.

Transient failures allow a user-initiated retry after any applicable server delay. The client stops waiting after 15 seconds. It never retries automatically. Cancelling a request cannot guarantee that an upstream operation already dispatched has stopped.

## Results dashboard

Calculate to compare current and qualified monthly costs and a separate hypothetical 20% Meterline commitment. Annual figures extrapolate twelve identical months. The waterfall shows marginal changes as strategies become available. Expand plan details for selected allocations, evidence and conditional trials. The expenditure chart uses selected plan charges before commitment.

When timing affects prices, switch between matched all-off-peak and all-peak scenarios. Incomplete coverage shows only priced subtotals. For complete results, estimated monthly savings including commitment determine messaging above $1,000 or below $50. No qualified improvement before commitment favors price alerts. Conflicting threshold bands suppress the promotion. Signup and inquiries are not connected.

### Per-workload recommendations

The assignment asks for three suitable models. Each priced workload shows up to three distinct qualified model assignments. A routed assignment includes both destinations. A cheaper processing variant on the current model can be selected separately. Neither the unchanged baseline nor conditional trials fill model slots.

The engine first requires a strict cost reduction in both matched periods, verified pricing and the original quality floor. A route must beat the best qualified single destination. Rank by lowest worst monthly expenditure, then lowest best expenditure, fewer strategies, fewer allocations and finally stable plan key. Keep the first configuration for each distinct host, model and traffic segment assignment. Changing the displayed pricing period updates amounts while preserving this order.

Each alternative compares its complete plan with the same baseline. Do not add alternatives, standalone strategies or the marginal waterfall to the selected savings. Only selected qualified plans and unchanged usage enter optimized expenditure. The hypothetical Meterline scenario discounts that residual once by 20%. Verify commercial eligibility and utilization before signing.

Expand a plan for evidence, assumptions and validation steps. Effort is a qualitative engineering estimate. A single migration or processing change is moderate. Routing or combining strategies is high because it requires coordination and additional validation. Benchmark scope and settings matter. Test quality and latency on representative traffic. Unconfirmed quality, cache reuse or batch conditions keep a trial outside all qualified savings.

## AI intake API (disabled)

`POST /api/intake` accepts uncompressed UTF-8 `application/json` with only a `description` string. The request body is limited to 32 KiB while streaming, with a two-second read deadline. The description must contain non-whitespace text and fit 2,000 UTF-16 code units before trimming. Browser requests with a foreign Origin are rejected.

**Privacy.** Once enabled, this feature sends the description to Google Gemini for extraction. Do not include secrets, credentials, personal information or proprietary prompts. The handler does not persist descriptions or log raw requests, responses or exceptions. Manual entry remains available locally.

Example request body

```json
{"description":"Support uses OpenAI gpt-6.3-astra for 1,000 monthly requests."}
```

A successful response has `requestId`, `reviewRequired: true` and 1–20 `workloads`. Each draft contains `values`, per-field `provenance` (explicit, inferred or missing) and warning codes. Missing data is null. Unknown or preview models are cleared for manual selection. Together AI still requires explicit consent. Numeric text matching checks literal support only and cannot verify units or semantic mapping. The client must assign fresh IDs, collect all corrections and consent, and run confirmed workload validation before estimation. No cost calculation runs here.

Errors contain `requestId` and `error` with `code`, `message` and `fields`. Invalid requests return 400, 403, 408, 413, 415 or 422. Throttling returns 429 with Retry-After. Configuration and admission failures return 503. Upstream failures and invalid output return 502, timeouts 504 and unexpected failures 500.

### Configuration and release gate

See [.env.example](.env.example). Keep `AI_INTAKE_ENABLED=false`. Server-only `GEMINI_API_KEY` and `GEMINI_INTAKE_MODEL` have no defaults. Use a reviewed, pinned Gemini model ID supporting [generateContent](https://ai.google.dev/api/generate-content) JSON Schema output. No model was live-tested. The adapter permits one attempt with 2,048 output tokens, an eight-second deadline, a 64 KiB response envelope and 32 KiB extracted JSON. No tools or URL retrieval are configured.

**No environment setting enables paid calls today.** The production route supplies neither admission guard and returns 503 for valid configured requests. Only tests inject approvals. Before deployment implement trusted-proxy per-IP throttling, exact prompt and schema token bounds (4,096 input tokens), verified model billing and atomic PostgreSQL reservation against the shared $5 UTC daily cap. Add dispatch deduplication and settlement, including conservative charging for ambiguous outcomes, as described in [ARCHITECTURE.md](ARCHITECTURE.md). The admission interface alone provides none of these protections. The UI can submit requests and show the unavailable response. Keep paid dispatch disabled until the safeguards are verified.

## Testing

Run `npm test` for one pass or `npm run test:watch` during development.
See [TESTS.md](TESTS.md) for setup, financial fixtures and coverage gaps.

## Development

Built as part of the Credex Web Development Intern
Assignment 2026.

## Author

Om Das Meena
