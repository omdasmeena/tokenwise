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

## Supabase database foundation

Manual estimation, AI fallback and builds require no database configuration. No project has been provisioned by this migration. The server adapter in `src/server/db.ts` creates the official JS client on first use. Its only operation today is a non-mutating connection check. No report, lead, sharing, email or budget endpoint is enabled.

### Set up a hosted development project

1. Create a dedicated development project in the [Supabase dashboard](https://supabase.com/dashboard). Review the plan and region first. Keep the database password in a password manager.
2. In **Connect**, copy the HTTPS project URL, not the PostgreSQL connection string. Under **Settings → API Keys**, create a dedicated [secret key](https://supabase.com/docs/guides/getting-started/api-keys). The adapter accepts the default hosted URL with a 20-character project ref and an `sb_secret_` credential. Custom domains, local endpoints, legacy JWTs and publishable keys are intentionally rejected.
3. Add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to the ignored `.env.local` using the empty entries in `.env.example`. Preserve existing settings. Never prefix secrets with `NEXT_PUBLIC_`, log them, put them in client code or commit the local file. Keep AI intake disabled. Restart the development server after changes.
4. For a fresh dashboard-managed project, open **SQL Editor**, check the selected project and run [the foundation migration](supabase/migrations/20261216180000_tokenwise_foundation.sql) as a single transaction. Record the applied filename. Apply future migrations once in timestamp order. For CLI-managed projects use the [migration workflow](https://supabase.com/docs/guides/deployment/database-migrations) from the start. Manually executing SQL does not register CLI history. Do not apply the same migration twice.
5. Verify the six tables, indexes and access controls using [TESTS.md](TESTS.md). Enable the Data API for the public schema to perform the server check. No anonymous policies are needed.

### Test the server connection

With Node 22.16 or newer and installed dependencies, the following PowerShell command performs a real, optional HEAD request from the repository root. It prints only a status. Use a trusted development environment with the intended project variables. Existing shell variables override the env file.

```powershell
node --env-file=.env.local --input-type=module -e "
import { createClient } from '@supabase/supabase-js';
try {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url) || !key?.startsWith('sb_secret_')) throw Error();
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    db: { retry: false }, global: { fetch: (url, init) => fetch(url, { ...init, redirect: 'error' }) }
  });
  const { error } = await db.from('estimates').select('id', { head: true }).limit(1);
  if (error) throw Error();
  console.log('Connection OK');
} catch { console.error('Database unavailable'); process.exitCode = 1; }
"
```

Check the URL, credential, migration, schema exposure and grants on failure. Do not relax RLS. The same probe is available to trusted server code as `database.checkConnection()`.

### Storage and access boundaries

All tables use [row level security](https://supabase.com/docs/guides/database/postgres/row-level-security) with no client policies. The migration revokes default table access from PUBLIC, anon, authenticated and service_role. The secret uses service_role, which **bypasses RLS**. Ordinary grants still matter. The only application grant is SELECT on estimates.id for the probe. The SDK types expose only this column. Extend grants and types with each future repository. Restrict any future RPC execution explicitly. No custom database functions are installed.

- **estimates** keeps immutable private workloads and recomputed engine results with an owner token digest, expiry, evaluation date and snapshot, engine and catalog versions. `privateSnapshot` validates rows and reviews and computes the result locally. Supply server-controlled dates. Never accept browser-calculated totals. JSON money and aggregate token counts stay decimal strings.
- **public_reports** stores a separate versioned projection, preview digest, expiry and revocation. Two independent UUIDv4 values supply 244 random bits for the default unique slug. One report can reference an estimate. Deleting an estimate preserves the report and clears its reference. No direct public reads or writes are granted.
- **leads** holds private email, company, role, spend band, consent purpose and version, and optional estimate and report links. Optional spending bounds use exact PostgreSQL numeric. Write decimal strings and project numeric values as text in future queries to avoid JavaScript rounding. Active price alerts deduplicate by normalized email. Independent inquiries remain possible. Record sending before dispatch and accepted, failed or unknown afterward. Never automatically resend an ambiguous delivery.
- **request_keys** scopes retries by anonymous session digest, route and request UUID. Future mutations must claim keys transactionally, reject changed payload digests and avoid duplicating leads, sends or owner credentials. Use a single database transaction for report and contact creation.
- **budget_days** and **intake_reservations** use integer micro-USD and a UTC day. Request UUIDs identify reservations. Only reserved, dispatched, settled and released lifecycle shapes are permitted.

### Publication and spending gates

SQL checks snapshot envelopes. The recursive public allowlist is enforced in application code by `publicSnapshotV1` in `src/server/reports/snapshot.ts`. Before granting writes, the future publisher must build from trusted server results, validate on write and read, reconcile amounts, verify ownership, show the exact preview and require consent tied to its digest. Use the same projection for every public surface. Allow only version/date metadata, numbered rows with catalog identities, request and token volumes, routing percentages, matched savings, totals and strategy changes. Exclude names, private IDs, free text, credentials and all contact data. Do not publish private JSON. Keep historical validators when versions change. No live sharing exists.

The $5 daily cap is **not enforced by tables alone**. Task 27 must verify the full billable upper bound, apply persistent rate limits and lock the UTC day row in a transaction. Claim the request ID and reserve the ceiling-rounded amount only if reserved plus settled plus the bound stays within 5,000,000 micro-USD. Commit before dispatch. Recheck the UTC day and transition once to dispatched. Settle once under lock, transferring the reservation to actual charges or the full bound if uncertain. Release only provably undispatched work. Never retry ambiguous dispatches. Until these controls exist, the production route remains fail-closed.

## Testing

Run `npm test` for one pass or `npm run test:watch` during development.
See [TESTS.md](TESTS.md) for setup, financial fixtures and coverage gaps.

## Development

Built as part of the Credex Web Development Intern
Assignment 2026.

## Author

Om Das Meena
