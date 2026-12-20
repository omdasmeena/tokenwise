# TokenWise — LLM Cost Optimizer

TokenWise helps engineers and founders check the monthly cost of LLM workloads before switching models or buying capacity. Enter usage without a login to compare provider plans and see how routing, caching, batching or a hypothetical Meterline commitment could affect the bill.

[Live calculator](https://tokenwise-6k71.vercel.app/) · [GitHub repository](https://github.com/omdasmeena/tokenwise) · [Demo video (38 seconds, silent MP4)](docs/demo/tokenwise.mp4) · [Checklist](SUBMISSION_CHECKLIST.md) · [CI](https://github.com/omdasmeena/tokenwise/actions/workflows/ci.yml)

## What works today

The public calculator opens without signing in. The screenshots and video show the manual flow from local production builds using synthetic inputs. The calculator computes the results. The walkthrough makes no AI, database or email requests.

| Feature | Production status |
| --- | --- |
| Workload editor | Live. Add multiple workloads, validate token counts and resume drafts when browser storage is available. |
| Plain-English intake | Disabled. Structured extraction and editable review have offline tests. Use manual entry. No Gemini billing profile has been approved. |
| Optimization | Live for supported workloads. Compare model changes, routing, caching and batching. Apply the hypothetical Meterline commitment to the remaining cost once. |
| Dashboard | Live. Inspect charts, savings by strategy, up to three recommendations and spend-dependent offers. |
| Lead capture and email | Disabled. Consent checks, Supabase persistence and transactional delivery have implementation and test coverage. The public app cannot register interest or send mail. |
| Sharing | Publishing is disabled. Report pages, dynamic social images and revocation have local test coverage. Hosted publication and revocation still need an end-to-end rehearsal. |

**Coverage limits.** The [pricing catalog](PRICING_SOURCES.md) lists 22 models across seven hosts. DeepSeek has two distinct direct models, Groq includes one preview, and missing output limits block Mistral and Together estimates. Only general Chat has [qualified benchmark matches](MODEL_TIERS.md). Other categories can show conditional candidates for evaluation. Their savings are excluded from qualified totals.

**Verification.** [Production mobile Lighthouse](docs/lighthouse/2026-12-20-mobile.json) scored **97 Performance, 100 Accessibility, 100 Best Practices and 92 SEO** on December 20. The Task 38 [local test run](TESTS.md) passed **356/356** across 29 files. These measurements cover separate builds.

## Architecture and stack

Next.js 16 App Router and React 19 render the editor and dashboard. The browser runs the deterministic TypeScript cost engine and renders Recharts charts with Tailwind CSS styling. Zod validates data at boundaries. Server routes recompute estimates before persistence and use restricted Supabase PostgreSQL functions. Protected writes depend on Upstash Redis admission controls. Gemini and Resend are optional server integrations. See the [architecture and data flow](ARCHITECTURE.md).

## Reproduce the demo

[Watch or download the MP4](docs/demo/tokenwise.mp4). If GitHub shows a file preview, choose **Download raw file**. Follow the workload entry at 0:03, review assumptions at 0:12, check the dashboard at 0:18 and compare alternatives at 0:24. The evidence panel opens at 0:29.

Choose OpenAI GPT-6.3 Astra in the repository catalog, 100,000 monthly requests, 1,500 input and 500 output tokens per request, Chat, Good enough is fine, and zero prefix and batch shares. For this example, confirm the general text chat assumption under **Review optimization assumptions**. Calculate, then inspect the first recommendation's evidence.

The [catalog](PRICING_SOURCES.md) applies $8 per million to 150 million input tokens and $40 per million to 50 million output tokens. The $3,200 monthly baseline falls to $1,200 in the qualified scenario. A separate hypothetical 20% discount saves $240 more. That leaves $960 and gives ($3,200 − $960) × 12 = $26,880 annualized savings. Without benchmark confirmation the example kept the qualified baseline at $3,200. Verify current prices and workload quality before switching.

| Start | Workload |
| --- | --- |
| ![Landing page](docs/demo/start.png) | ![Synthetic support chat inputs](docs/demo/workload.png) |
| **Monthly and annual comparison** | **Three options and trade-offs** |
| ![Provider and commitment savings](docs/demo/dashboard.png) | ![Ranked options for reviewed chat](docs/demo/options.png) |

## Quick start

Use Git, Node.js 22.16 and npm. For a fresh checkout run

~~~sh
git clone https://github.com/omdasmeena/tokenwise.git
cd tokenwise
npm ci
npm run dev
~~~

Open http://localhost:3000. Manual estimation needs no credentials. For production run `npm run build` then `npm start`. The build fetches Google fonts. To deploy the manual app, import the repository into Vercel as Next.js with the repository root, Node 22 and default build command. Set APP_BASE_URL to the exact HTTPS origin and check the canonical metadata for a different domain. Leave the four activation flags false. Verify signed-out access.

See [.env.example](.env.example). Skip environment setup for manual use. For optional services, copy the example to an ignored `.env.local` only if that file does not already exist. Restart the development server after edits. Keep secrets server-side. Leave PUBLIC_MUTATIONS_ENABLED, TRUST_VERCEL_PROXY, AI_INTAKE_ENABLED and REPORT_EMAIL_ENABLED false.

| Optional capability | Configuration |
| --- | --- |
| Storage | SUPABASE_URL, SUPABASE_SECRET_KEY and six ordered [migrations](supabase/migrations) |
| Protected writes | APP_BASE_URL, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, RATE_LIMIT_SECRET, TRUST_VERCEL_PROXY and PUBLIC_MUTATIONS_ENABLED |
| Extraction | AI_INTAKE_ENABLED, GEMINI_API_KEY, GEMINI_INTAKE_MODEL and approved billing evidence |
| Delivery | REPORT_EMAIL_ENABLED, RESEND_API_KEY and verified RESEND_FROM |
| Optional rate limits | REVOKE_PER_MINUTE, REPORT_EMAIL_IP_PER_HOUR, REPORT_EMAIL_RECIPIENT_PER_HOUR |
| Disposable development tests only | LEAD_TEST_TOKEN and REPORT_TEST_TOKEN for separate private clients. Never set these in production. |

## Decisions

1. **Calculate locally.** Users can compare costs without uploading workloads. Recomputing before storage adds work but prevents trusting client totals.
2. **Use AI only for drafts.** Review takes longer than automatic import and lets users correct uncertain units before pricing.
3. **Count each saving once.** Compare complete plans as model switching, routing, caching and batching become available. Apply the hypothetical commitment once to the remaining qualified cost. Order affects each strategy’s share of savings. The [retrospective](RETRO.md) explains the $400 overstatement this avoids in the demo.
4. **Allow shorter shortlists.** Weak evidence can leave fewer than three qualified choices. Conditional ideas stay outside the savings total.
5. **Use revocable links without accounts.** Separate public projections simplify sharing. Users must retain a private code and cannot recall downloaded copies.

## Estimating without AI

Open **Manual input**, select a provider and model, enter usage and choose **Calculate baseline cost**. The estimator runs locally without Gemini credentials, AI admission services or requests to the intake API.

**Use manual input** returns to existing drafts after an extraction failure. Switching modes cancels pending extraction and retains the description and any edited review in page memory. Returning to a review requires fresh confirmation. Only imported workload fields join local draft storage. Reloading clears the in-memory AI session.

Transient failures allow a user-initiated retry after any applicable server delay. The client stops waiting after 15 seconds. It never retries automatically. Cancelling a request cannot guarantee that an upstream operation already dispatched has stopped.

## Results dashboard

Calculate to compare current and qualified monthly costs and a separate hypothetical 20% Meterline commitment. Annual figures extrapolate twelve identical months. The waterfall shows marginal changes as strategies become available. Expand plan details for selected allocations, evidence and conditional trials. The expenditure chart uses selected plan charges before commitment.

When timing affects prices, switch between matched all-off-peak and all-peak scenarios. Incomplete coverage shows only priced subtotals. For complete results, estimated monthly savings including commitment determine messaging above $1,000 or below $50. No qualified improvement before commitment favors price alerts. Conflicting threshold bands suppress the promotion. Hosted submissions are closed.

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

**No environment setting enables paid calls today.** The route requires distributed admission and a reviewed billing profile. Only offline fixtures have approved cost evidence. Before deployment verify the complete model-specific prompt ceiling and provider billing contract. The UI can submit requests and show the unavailable response. Keep paid dispatch disabled until the safeguards are verified.

## Supabase database foundation

Manual estimation, AI fallback and builds require no database configuration. No project has been provisioned by this migration. The server adapter in `src/server/db.ts` creates the official JS client on first use. It supports a non-mutating connection check and restricted lead, report and email RPCs.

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

All tables use [row level security](https://supabase.com/docs/guides/database/postgres/row-level-security) with no client policies. The migration revokes default table access from PUBLIC, anon, authenticated and service_role. The secret uses service_role, which **bypasses RLS**. Ordinary grants still matter. The foundation grants SELECT on estimates.id for the probe. The lead migration separately grants execution of one function.

- **estimates** keeps immutable private workloads and recomputed engine results with an owner token digest, expiry, evaluation date and snapshot, engine and catalog versions. `privateSnapshot` validates rows and reviews and computes the result locally. Supply server-controlled dates. Never accept browser-calculated totals. JSON money and aggregate token counts stay decimal strings.
- **public_reports** stores a separate versioned projection, preview digest, expiry and revocation. Two independent UUIDv4 values supply 244 random bits for the default unique slug. One report can reference an estimate. Deleting an estimate preserves the report and clears its reference. No direct public reads or writes are granted.
- **leads** holds private email, company, role, spend band, consent purpose and version, and optional estimate and report links. Optional spending bounds use exact PostgreSQL numeric. Write decimal strings and project numeric values as text in future queries to avoid JavaScript rounding. Active price alerts deduplicate by normalized email. Independent inquiries remain possible. Record sending before dispatch and accepted, failed or unknown afterward. Never automatically resend an ambiguous delivery.
- **request_keys** scopes retries by anonymous session digest, route and request UUID. Future mutations must claim keys transactionally, reject changed payload digests and avoid duplicating leads, sends or owner credentials. Use a single database transaction for report and contact creation.
- **budget_days** and **intake_reservations** use integer micro-USD and a UTC day. Request UUIDs identify reservations. Only reserved, dispatched, settled and released lifecycle shapes are permitted.

### Publication and spending gates

SQL checks snapshot envelopes. The recursive public allowlist is enforced in application code by `publicSnapshotV1` in `src/server/reports/snapshot.ts`. The publisher must build from trusted server results, validate on write and read, reconcile amounts, verify ownership, show the exact preview and require consent tied to its digest. Use the same projection for every public surface. Allow only version/date metadata, numbered rows with catalog identities, request and token volumes, routing percentages, matched savings, totals and strategy changes. Exclude names, private IDs, free text, credentials and all contact data. Do not publish private JSON. Keep historical validators when versions change. Public creation is disabled by default.

The $5 daily cap is **not enforced by tables alone**. The server requires a verified billable upper bound, persistent rate limits and a locked database ledger. Claim the request ID and reserve the ceiling-rounded amount only if reserved plus settled plus the bound stays within 5,000,000 micro-USD. Commit before dispatch. Recheck the UTC day and transition once to dispatched. Settle once under lock, transferring the reservation to actual charges or the full bound if uncertain. Release only provably undispatched work. Never retry ambiguous dispatches. Until these controls exist, the production route remains fail-closed.

## Private lead capture

Only complete results can show a form. Both matched pricing scenarios must agree on the savings band. Estimated monthly savings including hypothetical commitment above $1,000 qualify for a fictional Meterline inquiry. Below $50 or with no qualified improvement, offer price alerts. Efficiency takes precedence. Calculation never submits contact information.

**Public writes are disabled.** Production defaults to 503. For a controlled API test only, use an isolated development instance configured for a disposable Supabase project with all six migrations. Supply a fresh random 32-byte lowercase hex LEAD_TEST_TOKEN in the server process and the matching Authorization bearer header in a private test client. Remove it afterward. Never put it in client code, browser storage, logs or a NEXT_PUBLIC variable. The dashboard sends no operator credential. Test its success path with mocked responses. Keep AI_INTAKE_ENABLED=false. See the Task 27 checklist before public signup.

### POST /api/leads

Send same-origin uncompressed application/json with Origin and a fresh UUIDv4 Idempotency-Key header. The streamed UTF-8 body is limited to 32 KiB. Use a strict object with these fields.

| Field | Contract |
| --- | --- |
| email | Required, trimmed, lowercased, valid address up to 254 characters |
| company, role | Optional, trimmed, 1–100 characters each |
| spendBand | Optional self-reported monthly USD band from src/contracts/lead.ts |
| purpose | meterline or price_alert |
| consent | Explicitly checked, must equal purpose. One inquiry or ongoing alerts, never publishing |
| workloads, reviews | Current manual rows and their reviewed assumptions keyed by workload ID |

The server validates and recomputes the private snapshot for the UTC day, including catalog and engine versions. It rechecks the dashboard classification. Client amounts, IDs of existing estimates or reports, owner digests and extra fields are rejected. The lead stores exact numeric bounds from both matched baseline costs. Conditional trials stay outside qualified savings.

Responses are no-store JSON with a single code. 200 accepted covers new and duplicate alerts. Errors include 400 invalid_json, 403 forbidden_origin, 408 timeout, 409 conflict, 413 request_too_large, 415 unsupported_media, 422 invalid_submission and 503 disabled or database_unavailable. Retry ambiguous failures with the same payload and key. The form remembers only the current attempt in memory. Reloading or starting a new inquiry can generate a new key.

### Database and follow-up

After separate approval, run [the lead migration](supabase/migrations/20261217090000_capture_lead.sql) once as migration owner after the foundation. Record it in migration history. Do not rerun the foundation. Verify only service_role can execute capture_lead among the API roles and that direct lead access remains denied. No table permissions or RLS policies change.

One transaction claims the request key, writes a private 24-hour estimate and records contact, purpose and versioned consent with server time. A random owner secret is hashed and discarded. The request UUID scopes one anonymous submission, with a domain-separated session digest and a separate normalized payload digest. Keep keys for 24 hours and purge expired keys and estimates operationally. Unpurged keys still deduplicate. Active alerts use the normalized email index. A duplicate keeps the original record untouched and discards the unused estimate. Separate inquiry keys allow repeat inquiries.

Contacts stay out of workload storage and public projections. Submitting a lead alone neither sends email nor publishes a report. The report workflow requires independent owner proof and preview-bound consent for report publication. A lead key grants no read or publishing rights. Define retention, withdrawal and recipient verification before launch.

## Transactional report email

**Disabled by default.** The dispatcher requires protected publication and separate IP and recipient admission. No public send endpoint exists. No Resend account, domain verification or live delivery is assumed. Current Meterline and alert submissions keep email_status at not_requested.

### Operator setup before activation

1. After separate approval apply [the report email migration](supabase/migrations/20261217110000_report_email.sql) once after the foundation and lead migrations. Check for preexisting dispatches or duplicate report requests first. Reconcile any historical records before adding constraints. Only service_role among API roles may execute the claim and finish functions. No direct table access is added.
2. Verify a sending domain with Resend using its DNS instructions. Create a sending-only key restricted to that domain. Store RESEND_API_KEY and RESEND_FROM (one bare verified-domain mailbox) in server secrets. The [resend.dev testing domain](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) restricts recipients to your own account email. The dispatcher rejects resend.dev senders. Use mocks for routine verification.
3. Set APP_BASE_URL to the canonical lowercase HTTPS origin without credentials, port, path, query or fragment. Use separate credentials per environment. Never derive links from request headers or accept sender, subject, body, recipient or URL overrides.
4. Keep REPORT_EMAIL_ENABLED=false and AI_INTAKE_ENABLED=false. Before email activation, verify protected publication, recipient limits and the claim lifecycle in an isolated deployment. The flag alone cannot authorize a send. Retain a kill switch.

### Publication and email consent

After ownership verification and explicit consent to share the exact preview and receive its transactional email, atomically save the report and one active save_report lead. Store the same estimate ID, report slug and preview digest (email_preview_digest), consent timestamp, consent_version `save_report-email-v1` and pending email status. Reuse the lead on replay. Never infer marketing permission. Call dispatchReport with the persisted lead UUID only after commit. Return the saved URL independently of email and expose only the sanitized emailStatus to the authorized UI.

The claim locks the lead and requires matching unexpired records, an unrevoked publication, matching preview consent, version metadata and matching private financial totals. Claim promptly before the private estimate expires. Ineligible associations cannot dispatch. The server checks the claimed recipient, slug and recomputed preview digest against the consented publication, validates the financial ledger and generates responsive HTML and text using the configured origin and /r/[slug]. Monthly savings compare baseline to qualified spend before commitment. Partial coverage is labeled. Matched pricing scenarios remain separate. Conditional trials are excluded. Provider metadata, contacts and private estimates stay out of the public projection.

### Dispatch and recovery

The claim transaction moves pending to sending once, generating a unique dispatch UUID. Only the winner receives the message inputs. A separate transaction records accepted with a provider ID, failed for definite rejection or local validation failure, or unknown for network ambiguity. Acceptance does not confirm inbox delivery. No webhook tracking exists.

The [Resend REST adapter](https://resend.com/docs/api-reference/emails/send-email) makes one POST with an eight-second timeout, no redirects and a bounded response. The [provider idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) is report/ followed by the dispatch UUID. Resend remembers keys for 24 hours. Database state blocks redispatch beyond that window. There is no exactly-once guarantee.

A crash after claim or an unsuccessful final update may leave sending even if the provider accepted the message. Report status as uncertain and reconcile stale sending or unknown records manually against provider history. Never automatically reset or resend. A confirmed outcome can be recorded against the original sending dispatch. A report may expire or be revoked after claim, so every view rechecks access. Revocation after a claim cannot prevent an external send already in progress. Provider acceptance does not establish inbox delivery. No external request runs inside a database transaction. Never log addresses, message bodies, credentials or provider responses.

## Private estimates and unlisted reports

The dashboard offers **Save and preview** only for priced or partial results. Calculation, inquiries and price alerts never publish. The production mutation routes return 503 unless explicitly activated with the required production safeguards. The read page requires no account.

### Setup and controlled verification

After separate review apply [the share migration](supabase/migrations/20261217130000_share_reports.sql) once as migration owner after the foundation, lead and email migrations. Apply migrations five and six as described below before using the current application. Verify the four RPCs grant execute only to service_role among API roles. Keep direct table access restricted. Do not rerun old migrations. No deployment is implied.

Use an isolated development process with a disposable Supabase project, a fresh random 32-byte lowercase hex REPORT_TEST_TOKEN and a private test client supplying its Bearer header. Never send the operator token to React. APP_BASE_URL must match the Origin header. Only development additionally allows http://localhost or http://127.0.0.1 with an optional port. Production and transactional email require the existing trusted HTTPS origin. Host and forwarding headers cannot choose report links. Keep AI_INTAKE_ENABLED and REPORT_EMAIL_ENABLED false.

### Mutation contracts

Use uncompressed same-origin JSON up to 32 KiB with a UUIDv4 Idempotency-Key. Private responses are no-store. Do not log requests, links, contacts, private response bodies or ownership secrets.

- POST /api/estimates accepts workloads and reviews. The server computes the UTC estimate, validates coverage and exact monetary reconciliation, stores the private snapshot and exact preview bytes, and returns result, estimateId, ownerToken, preview and previewDigest. Fully unavailable estimates cannot publish. A new random 256-bit bearer token is scoped to this estimate. Only its SHA-256 digest is stored. A reused creation UUID returns 409 to prevent credential replay. If the response is lost a fresh save can leave an orphan until expiry.
- POST /api/reports accepts estimateId, ownerToken, previewDigest and shareConsent set to true. Optional emailRequest contains email and separate consent set to true. The server locks the owned estimate and verifies the SHA-256 digest of its immutable schema-ordered preview. Publication commits the exact projection, timestamped consent, request key and optional private lead atomically. One report per estimate. Replays reuse the URL and original lead. Changed payloads conflict. A stale digest requires a new preview. A database trigger rejects changes to saved inputs, financial results, versions, ownership and preview bytes. After commit only the first publication calls the guarded dispatcher. Replays return the stored status without starting a second dispatch. Failure cannot roll back the report. A crash before claim can leave a pending lead for manual review. Never automatically drain pending test leads when activating delivery.
- DELETE /api/reports accepts a JSON object with managementCode alone, or estimateId and ownerToken for the original 24-hour path. Repeat revocation with a valid code succeeds until public expiry. Invalid credentials and expired reports share a generic failure. Revocation cannot recall downloaded copies or stop a provider request already in flight.
- GET /r/[slug] renders only a validated stored projection for 90 days unless revoked. Two UUIDv4 values form a 64-character lowercase hex link. The server checks expiry, revocation, version, nested allowlists, financial consistency and digest on every read. Missing, corrupt and inaccessible reports share the same unavailable page. Dynamic rendering, no-store, no-referrer and noindex limit caching and discovery. Anyone with the URL can read it. Keep previous validators and model identities available when introducing new catalog versions. No repricing occurs.

Purge expired private estimates and request keys operationally. Public snapshots survive private estimate deletion. Use the dashboard only with controlled fixtures until the production gates are reviewed.

## Social previews for unlisted reports

GET `/r/[slug]/opengraph-image` generates a 1200 x 630 PNG using Next.js ImageResponse and bundled Geist. The image reads only the validated public snapshot. It shows aggregate monthly USD, coverage, evaluation date and pricing catalog. Names, contact fields, raw descriptions, credentials and private IDs stay out of the image and tags.

The card compares baseline and optimized spend within each pricing period. It shows qualified savings and the separate hypothetical commitment adjustment. A zero baseline omits the percentage. Partial subtotals show the priced workload count. Headline amounts use the engine's cent rounding, with extra precision for small or otherwise indistinguishable values. Very long amounts use five significant digits in scientific notation. A tilde indicates omitted nonzero digits. The report page retains exact figures.

The page and its generic Open Graph and X metadata share one request-scoped lookup. The X card uses summary_large_image. Configure APP_BASE_URL as the trusted HTTPS origin before production. Development also accepts HTTP loopback. Without a valid origin the page omits social image links. Request headers never choose the origin. No live publication or external image service is required.

The public link grants read access to anyone who has it. Every image request checks the slug, expiry, revocation, snapshot and digest again. Unavailable images return a generic 404. HTML and PNG responses use no-store. Keep any reverse proxy or CDN from overriding it. Revoking a report blocks new reads at TokenWise. Social platforms may retain their own cached previews, and recipients may have downloaded copies.

## Production hardening and rollback (Task 35.2)

Keep PUBLIC_MUTATIONS_ENABLED, TRUST_VERCEL_PROXY, AI_INTAKE_ENABLED and REPORT_EMAIL_ENABLED
explicitly false in Production and Preview. Under Vercel project Settings > Environment Variables check
the scope and effective deployment for each name without exporting values. Omit LEAD_TEST_TOKEN and
REPORT_TEST_TOKEN. Leave RESEND_API_KEY unset. The test sender is invalid for production. No Gemini
key or model is needed. Check the Production domain and source SHA in Deployments. APP_BASE_URL must
equal `https://tokenwise-6k71.vercel.app`. If the primary domain changes, also update the fixed homepage
canonical in src/app/page.tsx and its tests. Never infer the canonical from request headers.

### Response policy

The production build enforces a same-origin CSP, blocks framing, plugins, external form actions, eval
and inline event handlers. Static Next hydration and inline chart styles still use unsafe-inline.
This leaves inline script injection risk. Preserve output escaping. Before tightening further, trial
nonce or hash policies in report-only mode on an isolated deployment. Nonces require dynamic rendering.
Keep reports local and redact sensitive URLs. The general referrer policy is strict-origin-when-cross-origin.
Report pages, images and API responses use no-referrer. Never apply a CDN cache override to these routes.
Check the actual edge after any future release for overridden headers or injected scripts.

### Proxy sign-off

Production admission requires NODE_ENV=production, VERCEL=1, VERCEL_ENV=production and explicit trust.
The application reads one normalized x-vercel-forwarded-for IP, ignores ordinary forwarding headers,
checks Origin against APP_BASE_URL and rejects cross-site fetches. Origin alone cannot protect a direct
origin or alternate deployment URL. Public writes also require the mutation flag. AI has a separate gate.

1. Inventory Production domains, deployment-specific URLs, aliases, preview hosts and any upstream
   proxies in Settings > Domains and Deployment Protection. Restrict alternate ingress to authenticated
   team members or deny it. Ensure direct origin access cannot avoid the firewall. Verify any existing
   protection exceptions. If an alternate route remains accessible it must have equivalent controls.
2. With separate approval, use a disposable environment matching the same ingress settings, protected
   by team authentication and with no production secrets. Keep all activation flags off. Use a temporary
   authenticated, read-only diagnostic that compares normalizeIp against the operator's independently
   known egress IP and returns only match, mismatch or invalid. Disable caching and header/body logging.
   Do not add public diagnostics or return raw IPs.
3. From two known networks check IPv4 and IPv6. Use controlled header fixtures for ordinary forwarding
   fields, a conflicting platform field, duplicate values and malformed identity. The only acceptable
   outcomes are the actual client identity or rejection. Check mapped IPv4 normalization. Verify
   unauthenticated access to the diagnostic is denied on every alias. Compare the actual production
   ingress configuration with the tested one. Any unverified upstream or identity source blocks trust.
4. Remove the diagnostic, verify it is inaccessible and record only date, deployment, pass/fail and
   reviewer. Recheck after routing changes. See [Vercel request headers](https://vercel.com/docs/headers/request-headers).

### Firewall setup for anonymous reads

Review [rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
[rule operators](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration) and
[pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) first.
Check project entitlement, existing rules and usage. Counters are regional. Hobby includes one rate-limit
rule within three custom rules and 1,000,000 allowed requests. Pro has up to 40 rules and usage billing.
Enterprise limits and pricing depend on the agreement. Do not accept new charges without approval.

In the project open Firewall > Configure > Custom Rules > New Rule. Use Request Path without query
parameters. For every rule below choose Rate Limit, Fixed Window, 60 seconds, IP as the sole key and
Too Many Requests (429). Count all matching requests, including misses and HEAD. Avoid grouping by slug.

| Available rules | Rule | Request Path conditions | Requests |
| --- | --- | --- | ---: |
| Two | Report PNG | Starts with `/r/` AND contains `/opengraph-image` | 20 |
| Two | Report HTML | Starts with `/r/` AND does not contain `/opengraph-image` | 60 |
| One | All reports | Starts with `/r/` | 20 |

Use either the first two rows or the shared stricter limit. Put the PNG rule first. Check for preceding
bypass rules. Save Rule, then Review Changes. Publish only in a separately authorized change.
Confirm matches in Firewall traffic for both routes and inspect 429s. Test enforcement in isolation
with a temporary low threshold. Log-only rules do not enforce. Do not exempt crawlers by user agent.
If unavailable, keep publication off and restrict report ingress until an equivalent approved edge
control exists. The mutation limiter does not protect anonymous reads.

### Isolated verification and release gates

- Run [the read-only checks](supabase/verify-production.sql) in Supabase SQL Editor as an authorized
  operator. Compare signatures with all six migrations. Expect only service_role SELECT on estimates.id,
  no client execution, one unstopped control row, no invariant failures and no unresolved balances.
  Investigate discrepancies without releasing reserved funds or replaying requests.
- For an authorized isolated rehearsal, use a disposable database with all migrations, fake provider
  adapters, synthetic estimates and protected test hosts. Keep production flags off. Drive the estimate,
  preview and publication handlers through the fixture harness. Require explicit sharing consent and
  no email request. Keep the management code only in private test memory.
- With ordinary cache behavior, open the report and social image twice from fresh sessions. Require
  200, no-store, no-referrer, no indexing, no shared cache HIT and no private identity or code in HTML,
  metadata or the PNG. Revoke via the fixture handler from a separate session, check invalid and repeated
  code behavior, then use a third session to request the same URLs without cache busters. Require 404
  and no-store on both. No sensitive request bodies, paths or screenshots in telemetry. Dispose of fixtures.
  Repeat through a protected equivalent CDN before sign-off. Third-party preview copies can persist.
- Keep trust, mutation, email and AI approvals separate. Verify Redis durability and eviction settings
  and the rollback target before any later activation. No flag changes are part of this hardening patch.

### Emergency rollback

Block writes at the edge first. If reads are leaking, deny report paths too. Restore the previously
verified disabled deployment via Deployments > Instant Rollback if available. Set all four flags false
in affected scopes and rebuild with those values before restoring traffic if necessary. Environment
edits alone do not change running deployments. Verify all aliases, disabled responses and ordinary
manual calculations. Preserve revocations, budget history, idempotency and rate-limit counters.
Do not replay mail or AI requests. Reconcile in-flight work before any reactivation.

## Task 27 admission and release checklist

Keep PUBLIC_MUTATIONS_ENABLED, TRUST_VERCEL_PROXY, REPORT_EMAIL_ENABLED and AI_INTAKE_ENABLED false. The deployment has no approved Gemini profile. No hosted configuration is implied.

1. Review [migration five](supabase/migrations/20261218150000_intake_budget.sql) after the four existing migrations. Apply it once as migration owner after approval. Confirm RLS, no table access for API roles, and service_role-only API execution on intake_budget(uuid,text,numeric). Review the singleton intake_control row and check for unsettled historical reservations. Do not rerun previous migrations.
2. Configure one dedicated durable Upstash Redis database shared across production instances. Disable eviction, use a single authoritative writer and test [EVAL](https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval) with GET, PTTL, INCR and EXPIRE. Set UPSTASH_REDIS_REST_URL to the HTTPS database origin and UPSTASH_REDIS_REST_TOKEN to the server-only write token from [REST settings](https://upstash.com/docs/redis/features/restapi). Supply RATE_LIMIT_SECRET as independent random 32-byte lowercase hex. Never use NEXT_PUBLIC_ or log headers. Coordinate secret rotation across instances during a write freeze long enough for old windows to expire. Rotation otherwise resets quotas.
3. Configure APP_BASE_URL as the exact public HTTPS origin, plus the existing restricted Supabase settings. Verify direct production Vercel ingress overwrites client-supplied [x-vercel-forwarded-for](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for), including duplicates and IPv6. Reject any bypass path. Only attest TRUST_VERCEL_PROXY after testing. The server also requires VERCEL=1 and VERCEL_ENV=production. Additional upstream proxies require a separate identity review. Ordinary X-Forwarded-For and X-Real-IP are ignored.
4. Apply the sixth migration and verify hosted RPC grants, Redis atomicity, edge rules and the browser release flow before enabling PUBLIC_MUTATIONS_ENABLED. Keep email and AI independently disabled. Local operator credentials work only in non-Vercel development on loopback and cannot enable mail. No environment flag can approve a Gemini model.

| Protected operation | Per canonical IP unless stated |
| --- | --- |
| Intake | 5/minute and 20/24 hours |
| Estimate | 30/minute |
| Publish | 10/minute and the shared 5/hour lead quota, including saves without email |
| Revoke | 10/minute independently so publication cannot exhaust revocation |
| Lead | 5/hour shared with publishing |
| Report email after commit | 5/hour plus 2/hour per normalized recipient across IPs and report IDs |

The optional caps REVOKE_PER_MINUTE, REPORT_EMAIL_IP_PER_HOUR and REPORT_EMAIL_RECIPIENT_PER_HOUR may only tighten these defaults. Revocation matches the share burst allowance. Mail matches lead volume with a smaller recipient allowance to reduce inbox abuse. Plus-address aliases and shared networks need monitoring.

Each fixed window starts at the first admitted attempt. One Lua command checks all applicable counters before incrementing them. The longest exhausted TTL rounded up supplies Retry-After on 429. A missing trusted identity, invalid configuration, malformed reply or Redis outage fails closed with 503. Redis has a 1.8-second deadline, no redirects, no local fallback and no automatic retry. Valid retries consume quota and keep existing database idempotency. Retry with the same publication key after the indicated delay. Only a newly committed report with separate consent attempts delivery admission. Mail denial leaves the URL usable, reports email unavailable and never claims the lead. Pending records require review and must never be drained automatically.

Report HTML and PNG remain anonymous and uncached. The operator reports one combined /r/ rule at 20 requests per IP per minute. Malformed slugs skip the database and unavailable snapshots skip image rendering. Valid random slugs still cost a database lookup. Do not cache financial responses to mitigate abuse.

### AI authorization budget

The global ceiling is 5,000,000 integer micro-USD per database UTC dispatch day. See [the protocol](ARCHITECTURE.md#atomic-reservation-protocol) and [model evidence](PROMPTS.md). The current model approval list is empty. The cap covers authorizations through this application, subject to correct provider bounds. It cannot cap the provider invoice, delayed billing, changes to provider terms or other clients sharing a project. Use isolated provider credentials and independent usage alerts. Investigate shutdowns and ambiguous calls against provider records before any manual intervention.

### Task 28 privacy decisions

When publishing, copy the public link for readers. Separately choose **Copy private code** and save it securely before changing the estimate or leaving. Anyone with that code can permanently revoke this one link. To revoke from any browser, open TokenWise, choose **Revoke a shared report**, paste the code and submit. The code works throughout the 90-day publication even after private estimate deletion. It never belongs in a URL, email, support ticket, analytics or logs. The app keeps it in memory and copies only on request. Clipboard history or synchronization can retain copies.

Identical authorized publication retries return the same code. If the code is lost, the original session may still have control while the estimate is active. Legacy links have only the original owner path. There is no account recovery, retroactive credential issuance or implemented operator takedown flow. Without either credential, the link remains available until expiry.

### Final release checks

1. On a project with migrations one through five, review and apply only [migration six](supabase/migrations/20261218170000_report_revocation.sql) as migration owner before deploying the new server. Check schema cache visibility, RLS, denied direct column access and function grants. Of the API roles only service_role may execute publish_managed_report(uuid,text,uuid,text,boolean,text,boolean,text) and revoke_by_code(text,text). Use a clean disposable database for the SQL tests. Keep writes closed on old application versions.
2. Verify the ingress, HTTPS origin, Redis no-eviction and quota settings, credential isolation and edge limits above. Check no-store on private responses, HTML and PNG through the actual CDN. Verify unavailable pages and image 404s after revocation from a second session. Suppress request bodies, private responses and report paths in telemetry. Disable session recording on these pages.
3. Review retention, expiry cleanup, contact deletion and unsubscribe procedures. Keep activation separate from deployment. Check user-facing closed/test notices before opening signup or publication. Require the verified sender and a separate approved model profile for the respective optional features. No activation is part of this change.

Partial-report email leads intentionally have null complete-spend bounds. The foundation schema requires omitted bounds when a complete estimate is unavailable. Claim and rendering use the matched subtotal and disclose coverage. This avoids reporting incomplete spending as complete. If sales needs subtotals, introduce separate coverage and subtotal fields with explicit semantics.

## Continuous integration

[TokenWise CI](.github/workflows/ci.yml) checks pushes to main, pull requests targeting main and manual runs from the Actions tab. A new run supersedes an older run on the same ref. One Ubuntu 24.04 job uses Node 22.x, read-only repository access and a 20-minute timeout. The npm download cache uses package-lock.json. Each run installs dependencies from scratch.

To reproduce locally, use a fresh checkout with Node 22.13 or newer in the 22.x line. Leave local environment files out of the checkout. No application credentials are required.

```sh
npm ci
npm run lint
npx next typegen
npx tsc --noEmit
npm test
npm run build
```

Next generates route declarations before TypeScript runs. Vitest runs once. The build downloads Geist and Geist Mono from Google Fonts. See [test scope and troubleshooting](TESTS.md#continuous-integration) for the release checks outside CI. CI does not deploy.

## Testing

Run `npm test` for one pass or `npm run test:watch` during development.
See [TESTS.md](TESTS.md) for setup, financial fixtures and coverage gaps.

## Development

Built as part of the Credex Web Development Intern
Assignment 2026.

## Author

Om Das Meena
