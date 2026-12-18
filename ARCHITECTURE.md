# TokenWise architecture

**Design for review · Credex Web Development Intern Assignment 2026**

## 1. Product and scope

TokenWise would give developers and engineering teams a free, reproducible estimate of monthly and annual LLM costs and the savings available under stated assumptions. Users could calculate without an account, email address or AI call. Meterline, a fictional capacity seller, would receive leads only when users opt in.

The repository currently contains a starter App Router page, layout, global styles, favicon and public assets. The features, services, tables, limits and operational targets below are proposals. No provider prices, model rankings or service guarantees have been verified for this design.

### Six-day MVP

Build one application with a reviewed pricing catalog, deterministic estimator, editable AI intake, dashboard, consent-based report saving, transactional email and separate lead actions. Include all validation, privacy controls, rate limits, atomic budget enforcement and release checks from day one. Section 19 describes later operational improvements. This proposal describes the target system. See README.md for current implementation and release gates.

## 2. Technology choices

| Layer | Choice and reason |
| --- | --- |
| Existing application | Next.js 16.5.1, React 19.3.1 and strict TypeScript 5. Keep one deployment for pages and HTTP handlers. Preserve the existing @/* alias to src/* and Tailwind 4.3.3 Turbopack configuration. |
| Proposed UI | Use selected shadcn/ui controls for accessible forms and Recharts for the interactive breakdown. Always provide equivalent text and tables. |
| Contracts and intake | Zod for runtime validation and inferred TypeScript types. Gemini would extract fields on the server only. |
| Persistence | Supabase PostgreSQL for transactional budget enforcement, immutable estimates and private contacts. Upstash Redis for short-lived distributed request counters. |
| Delivery | Resend for transactional messages. Send the report link directly after the database transaction commits. |
| Quality and hosting | Vitest for pure calculations and contracts, browser tests for user flows, GitHub Actions for checks, Vercel for previews and production. |

Only the starter dependencies and dev, build, start and lint scripts are present. Validate proposed SDK compatibility, service quotas, data processing terms and costs before adoption.

## 3. Proposed repository layout

Existing files and proposed additions are shown together. Braces group sibling files. Generated directories are omitted.

~~~text
tokenwise/
  AGENTS.md  ARCHITECTURE.md  README.md  .gitignore
  package.json  package-lock.json  tsconfig.json  next-env.d.ts
  next.config.ts  eslint.config.mjs  vitest.config.ts
  .github/workflows/ci.yml
  public/
  supabase/migrations/
  src/
    app/
      layout.tsx  page.tsx  globals.css  favicon.ico
      r/[slug]/
        page.tsx  not-found.tsx  opengraph-image.tsx
      api/
        intake/route.ts
        estimates/route.ts
        reports/route.ts
        leads/route.ts
    components/
      ui/
      intake/{DescriptionForm,ReviewFields}.tsx
      workload/{Estimator,WorkloadList,WorkloadRow}.tsx
      results/{Dashboard,Totals,ModelTable,StrategyChart,LineAdvice}.tsx
      conversion/{SaveReportForm,PublicPreview,LeadForm}.tsx
    hooks/useWorkloadDraft.ts
    contracts/{workload,intake,estimate,report,lead}.ts
    domain/
      catalog/{types,models,prices,evidence,eligibility}.ts
      cost/{money,baseline,plans,price,rank,attribute,estimate}.ts
    server/
      {env,db,guards,rateLimit,budget}.ts
      intake/{gemini,prompt,normalize}.ts
      reports/{repository,projectPublic,metadata}.ts
      leads/{repository,resend}.ts
  tests/{unit,fixtures,integration,e2e}/
~~~

## 4. System boundaries

~~~mermaid
flowchart TD
  U[Browser and local draft] -->|Optional description| I[Intake handler]
  I --> G[Request guards and Redis]
  I -->|Reserve before dispatch| P[(Private PostgreSQL)]
  I -->|One bounded call| AI[Gemini]
  AI --> V[Validate and mark inferred fields]
  V --> R[Editable review]
  U -->|Manual rows| R
  R -->|Confirmed rows| E[Estimate handler]
  E --> G
  E --> C[Pure cost engine and versioned catalog]
  C --> D[Results in browser]
  E -->|Private snapshot| P
  D -->|Explicit share or signup| S[Report and lead handlers]
  S --> G
  S --> P
  P -->|Public projection only| H[Report page and social image]
  S -->|After save commits, email report URL| M[Resend]
~~~

Each public write must pass guards before expensive work. The diagram shows dependencies, with execution order specified below. Only server modules may access external services. Mark them server-only and enforce import boundaries in lint checks. Domain functions accept plain typed data and have no network, UI, clock or database dependencies.

## 5. User journey

1. Start with an empty row, restore a local draft or describe usage in plain English. Explain external processing before submission.
2. Add, edit or remove rows. Review highlighted guesses and fill gaps. Show units beside each field.
3. Confirm the reviewed rows and calculate. Show current and optimized monthly and annual totals, savings, assumptions, trade-offs and source dates.
4. Expand each workload to inspect recommendations and up to three suitable models. Compare incremental savings by strategy.
5. Offer Save report after results. Above $1,000 monthly savings, promote Meterline. Below $50 or when no cheaper feasible plan exists, offer price alerts. At exactly $50 or $1,000 use the standard report action unless already efficient. Compare unrounded totals.
6. Keep price alerts and Meterline inquiries independent of publication. Neither action grants sharing consent.

### Save report

1. The user views results without providing contact information.
2. The user saves privately. A report email is optional and requires separate consent.
3. Show the exact public fields from section 14, including volumes. Explain that anyone with the URL can view them. Require an unchecked sharing consent box to be selected. Changes to results invalidate the preview and consent.
4. The backend verifies ownership, consent and the preview version against the immutable estimate. In a transaction, create or retrieve the active report URL for that estimate.
5. Only for email requests, store the private lead with the report reference, consent timestamp and policy version. Commit both records together. Roll back on failure.
6. After admission and separate consent, send a transactional email containing the canonical report URL via Resend. Display the same URL, private management code for managed reports and email status on screen. Saving grants no marketing permission.

## 6. Data flow and trust

Description → bounded server request → extraction JSON → validated partial rows with provenance → user corrections → strict confirmed rows → deterministic estimate → private snapshot → optional public projection or private lead.

The manual path joins at editable rows. Editing invalidates confirmation and stale results. The browser sends usage data only. Server handlers select the catalog, recompute all prices and issue a short-lived random owner token scoped to the estimate. Keep the token in memory, store only its digest and require it for publication. A public slug conveys read access only. Review is a user interaction requirement. A confirmation flag alone cannot prove a human reviewed a submission.

## 7. Frontend components

Use a Server Component for the page shell and public report. Pass a small model selector catalog to a client Estimator with a reducer for editing, extracting, reviewing, calculating and viewing results. Ignore late responses after edits. Keep row IDs stable when reordering.

WorkloadRow collects provider, model, requests/month, average input and output tokens/request, task, quality floor, repeated input prefix percentage and batch-eligible request percentage. Filter models by provider. Explain that repeated text may still miss a cache. Show the task default from section 10 and let users review, override or disable routing per row.

Persist versioned structured rows in localStorage after hydration. Validate restored data, flag retired models, reset review and provide Clear draft. Exclude raw descriptions, owner tokens, management codes and contact details. Warn about shared devices. If storage fails, keep editing in memory.

Dashboard consumes a read-only result contract. Use keyboard-accessible controls, inline errors, a focusable review summary and a text equivalent for every chart. Mount SaveReportForm and LeadForm only after results. Public views omit owner actions.

## 8. HTTP contracts

Task 23 creates a new private estimate inside the lead transaction. No prior estimate ID, owner token or report link is accepted. The server discards the owner secret after hashing. Each submission UUID identifies one anonymous retry scope. The in-memory owner token authorizes publication and original-session revocation for the 24-hour private estimate. New reports also have an independent revocation capability. Production lead writes default to closed and require explicit protected activation.

Use App Router route handlers in the Node runtime. Validate JSON and reject unknown keys. Private responses use no-store. Mutations carry a request ID for deduplication. Scope replay records to an anonymous session and payload digest, reject conflicting reuse and never replay credentials to a different session.

| Method and route | Input | Success |
| --- | --- | --- |
| POST /api/intake | description | 200 partial rows, provenance, warnings and review required |
| POST /api/estimates | confirmed rows and optional routing details | 200 totals, line plans, comparison, strategy deltas, versions, public preview and its digest, estimate ID and owner token |
| POST /api/reports | estimate ID, owner token, preview digest, explicit sharing consent, optional emailRequest with separate consent | 201 created or 200 reused, URL and email status |
| DELETE /api/reports | managementCode or original estimate ID and owner token | revoke one report until public expiry with code, or during private estimate lifetime with owner token |
| GET /r/[slug] | opaque slug | 200 public HTML with metadata or 404 |
| GET /r/[slug]/opengraph-image | same slug | dynamic image of approved aggregate fields or 404 |
| POST /api/leads | reviewed workloads, request UUID, alert or inquiry purpose, email, optional contact fields and separate consent | 200 recorded privately without publishing |

Use a stable error code, safe message, field paths and request ID. Return 400 for malformed JSON, 413 for excess bytes, 422 for invalid fields, 409 for replay conflicts, 429 with Retry-After for throttling or exhausted budget and 503 for unavailable dependencies. Hide missing or unauthorized estimate details behind the same 404. A failed snapshot write may return calculated results with a persistence warning and disable sharing and signup until a successful recalculation.

## 9. PostgreSQL schema

Proposed logical tables use UTC timestamps, UUID primary keys unless specified, foreign keys and constrained enums. Validate versioned JSON at both write and read boundaries.

| Table | Key fields and constraints |
| --- | --- |
| estimates | id, owner_digest, rows_json, result_json, catalog_version, engine_version, created_at, expires_at |
| public_reports | slug text primary key, estimate_id unique nullable FK with ON DELETE SET NULL, public_json, created_at, expires_at, revoked_at, nullable revocation_digest |
| leads | id, estimate_id nullable FK with ON DELETE SET NULL, email, company?, role?, spend_band?, purpose, consent_at, consent_version, report_slug nullable FK with ON DELETE SET NULL, email_status, status, created_at |
| budget_days | utc_day date primary key, reserved_micro_usd bigint, settled_micro_usd bigint, nonnegative checks and combined maximum 5,000,000 |
| intake_reservations | request_id primary key, utc_day FK, maximum_micro_usd, charged_micro_usd?, status, created_at, dispatched_at? |
| request_keys | session_digest, route, request_id composite primary key, payload_digest, resource_id?, status, expires_at |

Index expiry columns, reservations by day and status, and lead references. Deduplicate active alerts by normalized email and purpose. Use the save request key to prevent duplicate leads and sends. Mark email as sending before dispatch and record accepted, failed or unknown afterward. Never automatically resend an ambiguous attempt.

### Report ownership after estimate deletion

The server computes HMAC-SHA256 keyed by the random 256-bit owner token over tokenwise:revoke:v1: followed by the lowercase estimate UUID. The private response carries tw1, the public slug and the hex MAC separated by dots. Knowledge of the slug or stored owner digest cannot reproduce the MAC. Replays with the same owner and estimate derive the same secret without a plaintext credential store. Keep this version stable for retries.

Migration six wraps the existing locked publication transaction. Only a new row gets SHA-256 of the hex MAC. Mismatch aborts the transaction. Legacy null digests stay null. The server passes only the slug and digest to revoke_by_code, which locks that report, checks expiry and sets revoked_at once. Both new functions are SECURITY DEFINER with an empty search path and service_role execution among API roles. Neither anonymous reads nor email claims select the proof. Redeeming requires same-origin JSON, the protected revoke quota and an idempotency header. Row state makes repeated deletion safe even with a fresh request UUID. No estimate lookup, login or recovery service is needed to redeem a saved code.

Private estimates and lead snapshots use the server engine. Publication freezes its validated public projection. HTML, social rendering and email use stored values without repricing. Matched scenarios keep qualified savings separate from the commitment discount. Partial reports omit complete lead spending bounds and disclose the priced subset. Before sending, match the claim recipient and slug to the authorized request and the checked snapshot digest to consent. A failed check records failure without sending or reversing publication.

## 10. Deterministic cost engine

### Catalog and evidence

Target flagship, mid-tier and smallest offerings for OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and Groq. Key entries by hosting provider and exact model revision. Record tier separately from task suitability. Require reviewed coverage of all 18 provider/tier slots before claiming full coverage. Flag unavailable slots explicitly.

Each versioned rate record needs currency, billing unit, effective date, context bands, region, input/output rates, cache read/write/storage rules, batch eligibility, minimums, rounding and allowable combinations. Attach official pricing and restriction URLs, retrieval dates and reviewer notes. For task evidence record the original benchmark publication or official model card, task, model revision, metric direction, evaluation settings and limitations. Compare only compatible evaluations. Missing evidence excludes a recommendation. Missing prices block affected estimates with an explanation. Never substitute zero or infer quality from tier.

**Official provider pricing is required** for every rate and discount used in the provider calculation. Keep the hypothetical Meterline scenario separate. Require task-specific benchmark evidence for each recommended model and workload task. A generic leaderboard cannot establish suitability. Publish the reviewed sources, evaluation criteria and thresholds with each catalog version.

### Task types and routing assumptions

These are the only task values accepted by the UI, confirmed schema and engine. The percentages are proposed scenario assumptions for review, with no empirical claim. They describe shares of requests, independent of token and batch percentages.

| Task type | Assumed easy requests | Example of potentially easy traffic |
| --- | ---: | --- |
| Chat | 40% | Routine FAQs |
| Classification / Extraction | 70% | Fixed labels or regular fields |
| Summarization | 50% | Short, structured documents |
| Code Generation | 25% | Repetitive boilerplate |
| RAG / Q&A | 35% | Direct lookup in one retrieved passage |
| Agentic / Multi-step | 15% | Simple tool selection |

Show the assumed percentage before calculation. Allow an override from 0 to 100% and record its source and policy version. Reset to the new default when the task changes and require fresh review. Without review, omit routing. Zero disables it. At 100% evaluate a whole-row replacement. Label all savings as estimates with no guarantee, including in public reports.

### Quality requirements

Use exactly these three user-facing values. For each task and model revision, the versioned catalog assigns the highest internal grade whose documented benchmark criteria are met. Grade 3 requires frontier criteria, grade 2 the standard task threshold and grade 1 minimum viability. Missing evidence or thresholds make a candidate ineligible.

| Quality requirement | Allowed internal grades for every destination |
| --- | --- |
| Must stay frontier | 3 only |
| Good enough is fine | 2 or 3 |
| Cheapest that works | 1, 2 or 3 |

Evaluate the same rule for both traffic segments using evidence applicable to each segment. Never lower the floor for easy requests. Where difficulty-specific evidence is missing, require whole-task qualification. Suppress routing if either destination fails, if the traffic cannot be separated safely or if routing cannot improve the best single-model plan.

### Calculation pipeline

1. Validate provider/model pairs and context limits. Start with standard on-demand traffic and no existing discounts. Label this modeled baseline. Actual invoices can differ.
2. For N monthly requests with I input and O output tokens per request, a flat per-million rate gives monthly USD = N × (I × inputRate + O × outputRate) / 1,000,000. Use the applicable billing function for nonlinear schedules. Aggregate shared volume tiers at their billing scope.
3. Filter alternatives by task, quality floor, evidence, context, required capabilities and user constraints. Rank feasible models by comparable monthly cost, then evidence compatibility and stable ID. Show up to three with reasons and gaps. Keep the current plan as a fallback.
4. Generate feasible plans for each model and permitted traffic split. Estimate cacheable tokens from the repeated prefix, apply minimum prefix and lifetime rules, and charge writes, reads and storage. Require a documented reuse scenario for hits. Without one, show potential separately. Batch only eligible requests within latency constraints.
5. Treat a downgrade as whole-row replacement. Routing splits easy and demanding requests between qualified models. Use the reviewed split and enforce the row quality requirement on both destinations. Assume equal average token counts across segments unless supplied. Flag cross-model tokenization uncertainty.
6. Apply the **assumed 20% Meterline discount** once to eligible residual spend in a clearly labeled scenario. Show the estimate without commitment alongside it. Assume no stacking on specialty rates unless eligibility is documented. This is a hypothetical offer.
7. Choose the least expensive evaluated feasible plan including the unchanged baseline. Show assumptions and excluded strategies. Annualize monthly amounts by 12 assuming stable usage and rates.

Use exact decimal arithmetic for rates and intermediate amounts, integer counts, and decimal strings over JSON. Respect provider billing precision before display rounding. Allocate any display-cent remainder deterministically so visible totals reconcile.

## 11. No double-counting of savings

Price complete plans from disjoint traffic segments. For each request group assign one destination model and one permitted billing combination. Count every input token once as regular, cache write or cache read according to the provider tariff, with explicit surcharges where required. Count output once. Split integer traffic with deterministic remainder allocation.

For example, a 60% repeated prefix and 40% batch eligibility describe different units. They do not imply 24% combined eligibility. If overlap or compatibility is unknown, evaluate mutually exclusive plans and retain the cheaper feasible one. Never add independent best-case savings.

Build a waterfall by expanding allowed strategies in fixed order — replacement, routing, caching, batch, commitment. At each step reprice the best complete plan, retaining all previous candidates. Attribute the drop from the preceding minimum to that step. These marginal contributions depend on order and may include interactions. Show the winning configuration separately. For costs C0 through C5, the sum of all five drops must equal C0 − C5. Annual savings equal 12 times that difference.

## 12. AI intake and validation

Send only the description, extraction instructions, supported identifiers and a compact field schema to one pinned Gemini model. Treat text as untrusted data. Disable tools and external retrieval. Request structured output if supported and validate independently with Zod. Reject prices, advice, executable content and extra fields.

Use a partial extraction schema with nullable values and per-field source labels of explicit, inferred or missing. Check explicit values against supplied evidence spans where possible. Mark uncertain mappings inferred. Never silently convert missing usage to zero. Display provenance beside fields and require explicit review.

The confirmed schema requires 1–20 rows, positive integer requests, nonnegative integer token averages with positive combined usage, finite percentages from 0 to 100, known provider/model pairs and enumerated task and quality values. Share the exact task and quality enums in section 10 across both schemas. Leave ambiguous matches missing for manual review. Reject unsafe numeric ranges, invalid splits and context overflow.

## 13. Failure handling

| Situation | Proposed behavior |
| --- | --- |
| Ambiguous units, missing fields or unknown model | Preserve valid fields, highlight gaps and request manual correction. |
| Malformed response, refusal or schema failure | Discard unsafe output and open manual editing with existing rows intact. |
| Timeout, provider outage or exhausted quota | Explain availability briefly, offer immediate manual entry and avoid automatic retries. |
| Budget or rate guard unavailable | Disable paid intake. Keep the local editor usable. Apply independent limits to other routes. |
| Email outage | Keep the estimate and report available. Show the saved URL and failed or unknown email status without claiming delivery. |

Keep the description in the current tab only for user correction. Never send it to a second provider automatically.

## 14. Security and privacy

Keep Gemini, database, Redis, Resend and session signing credentials in server environment settings. Validate configuration at startup per feature. Separate preview and production credentials. Restrict database roles, enable row-level security and deny direct anonymous table access. Give public rendering a narrow read function returning only approved fields.

Use HTTPS, same-origin mutation checks, secure HttpOnly SameSite session cookies, parameterized queries and escaped text. Avoid logging bodies, email, tokens, full share links or raw IPs. Redact provider errors. Never put private data in metadata, analytics or image generation.

Generate slugs from at least 128 random bits with a uniqueness constraint. Preview and publish the same immutable allowlist. For every numbered workload include current and proposed provider and model identifiers, monthly request count, input and output tokens per request and monthly token totals, and estimated monthly and annual savings. Include aggregate costs and savings, strategy deltas, numeric routing assumptions and versions. Exclude email, company name, role, spend band, all other contact details, raw workload descriptions, free text, credentials, private IDs and any other private information. Build the preview server-side and reject a mismatched digest or missing consent before publication. Use the same projection for HTML, dynamic Open Graph image and Twitter/X summary_large_image metadata. Build canonical links from configured origin. Mark reports noindex. Warn that forwarded links and third-party preview caches can expose shared amounts and volumes.

Retention is 24 hours for private estimates, and 90 days for shared reports. Enforce expiry and revocation on every read, including image requests. Use a documented daily manual purge for the MVP. Define contact retention, unsubscribe, deletion and processor policies before launch. Require separate opt-in for ongoing alerts. A transactional receipt must not enroll someone in marketing.

## 15. Abuse controls and hard daily AI budget

Initial limits are design assumptions. Enforce streamed byte limits before parsing, even without Content-Length. Cap requests at 32 KiB, descriptions at 2,000 characters, email at 254 characters and company and role at 100 characters each. Use enumerated spend bands. Reject compressed bodies unless decoded size is bounded.

Derive IP only from a verified hosting proxy configuration. Use a rotating keyed digest in atomic Redis counters with expiry. Start with 5 intake attempts per minute and 20 per day per IP, 30 estimates per minute, 10 shares per minute and 5 lead submissions per hour. Apply both share and lead limits to report saves. Add recipient throttling and separate public-read limits. Monitor shared-network false positives. Fail closed for unguarded writes.

### Implemented admission boundary

The Node handlers check bounded JSON, consent and schema before paid infrastructure. Estimates and leads validate rows and assumptions before admission and run the financial engine afterward. Protected requests require the configured HTTPS Origin, direct Vercel production attestation and a single platform-provided IP. IPv6 is canonicalized and IPv4-mapped addresses share IPv4 counters. No arbitrary forwarding chain is parsed. One Upstash EVAL applies the [route policies](README.md#task-27-admission-and-release-checklist) to bounded HMAC-SHA256 keys. Windows are relative to first admission. The Redis day lasts 86,400 seconds, independent of the database UTC budget. Horizon boundaries permit bursts. Manual key rotation requires coordinating all writers.

Pre-publication throttling uses share and lead counters. After commit only a new consented report can attempt separate IP and recipient admission before claim. Failures leave publication intact. The claim database constraint remains authoritative for duplicate dispatch. Distinct caller IPs cannot reset a recipient window. Neither operator-mode access nor unauthenticated reads initiate email.

The fifth migration exposes only intake_budget to the server role for budget accounting. A single locked intake_control row serializes the short transactions and shutdown decision, followed by reservation then day updates. No database lock spans a model request. Shutdown rejects new reservations and releases undispatched claims on dispatch attempts. There is no public reset RPC. Check invariant_failed, observed_micro_usd and the control timestamp as migration owner. Investigate provider records and repair the bound before a reviewed manual reset.

The settlement action accepts an integer observation or null for unknown billing. The database retains the original maximum in the capped ledger on a violation and records the uncapped observation separately when known. Inconsistent billing categories or revision drift can signal violation even below the monetary ceiling. Duplicate settlements with the same observation are harmless. A conflicting settlement cannot change an earlier one. A failed or ambiguous RPC never authorizes a provider retry. Failed reconciliation can strand a reservation. If a shutdown transaction itself cannot commit, the database cannot record the alert. Monitor unfinished dispatches, turn off AI on reconciliation faults and investigate before reactivation.

The UTC dispatch transition defines the accounting day. A reservation crossing midnight before dispatch is released and the request fails closed. A fresh operation must reserve again. A call in flight at midnight settles against its original dispatch day regardless of provider posting date. Retain reservation identifiers and never automatically expire an uncertain charge.

### Atomic reservation protocol

Define the cap as USD 5 of maximum billable intake usage authorized per UTC dispatch day across all instances. PostgreSQL is the sole authority. Redis counters cannot authorize spending.

1. Calculate an integer micro-USD upper bound B rounded up from verified maximum billable units and rates, including hidden reasoning, overhead and any minimum fees. Disable calls when any bound is unknown or stale.
2. In one transaction deduplicate the request, create the database UTC day row if absent and conditionally increment reserved by B only when settled + reserved + B ≤ 5,000,000. Insert the reservation in the same transaction. Roll back on conflict or insufficient funds. Never call Gemini before commit.
3. Atomically transition reserved to dispatched once, checking the UTC day again. Release an undispatched reservation on rollover and require a fresh operation. Disable SDK retries. A duplicate or ambiguous dispatch must never trigger another call under that reservation.
4. Settle once under a lock by subtracting B from reserved and adding verified actual cost rounded up to settled. If billing is uncertain, charge the full B against the day. Release only provably undispatched work. A timeout, crash or missing usage record cannot restore spendable capacity automatically.
5. Alert on anomalies and disable intake on pricing drift. Isolate credentials and prohibit other paid paths. Reconcile against provider usage without reopening uncertain reservations.

This bounds authorized usage under verified billing assumptions. Provider invoice time zones, delayed charges, taxes and externally used credentials require separate verification. If the required billing-day ceiling cannot be guaranteed, keep paid intake disabled and serve manual entry.

## 16. Verification plan

**MVP release requirements** include at least eight automated tests. The minimum suite below specifies five cost engine tests, two LLM validation tests and one database test.

| Test | Expected behavior |
| --- | --- |
| 1. Cost baseline | Multiple rows sum correctly and annual cost equals twelve monthly periods. |
| 2. Cost caching | Ineligible prefixes save nothing and eligible scenarios include write costs. |
| 3. Cost batch | Only eligible requests receive batch rates and prohibited combinations are excluded. |
| 4. Cost routing | Reviewed overrides conserve requests and cannot bypass frontier eligibility. |
| 5. Cost attribution | Replacement and routing cannot duplicate savings. Commitment applies once and strategy deltas reconcile. |
| 6. LLM validation | Valid partial JSON preserves inferred fields and requires review. |
| 7. LLM validation | Invalid enums, malformed JSON and unexpected pricing fields trigger safe fallback. |
| 8. Budget concurrency | Simultaneous reservations cannot authorize more than USD 5 per UTC day. |

Run Lighthouse in mobile mode against the production build on the estimator and a representative public report. Require **Performance >= 85**, **Accessibility >= 90** and **Best Practices >= 90** on each. Record measured scores before release. These are targets only.

### Additional coverage

- **Vitest unit tests** — synthetic labeled tariffs, context boundaries, cache minimums, batch exclusions, routing eligibility, ties, zero savings, rounding and exact CTA thresholds.
- **Property tests** — conserve requests and tokens, preserve the baseline option, reconcile all strategy deltas and reproduce results from pinned versions.
- **Contract tests** — malformed extraction, fabricated prices, injection text, extra keys, missing units, oversized streams and restored drafts.
- **Integration tests** — concurrent reservations near the cap, duplicate dispatch, settlement replay, midnight rollover, crash recovery, Redis failure, unauthorized reads and mail deduplication.
- **Browser tests** — keyboard navigation, reload, review gate, manual fallback, multi-row edits, chart alternatives, signup after results and anonymous sharing. Scan HTML, metadata and image inputs for seeded private values.
- **Release checks** — audit catalog citations and coverage, test migrations and check the save flow with mocked external providers. Keep live paid calls out of CI.

## 17. Deployment

Propose one Vercel project with isolated preview data and production services in nearby regions. GitHub Actions would run locked dependency installation, lint, strict type checking, tests and production build. Apply reviewed backward-compatible migrations before deploying dependent handlers. Pin catalog and engine versions to each release. Roll back application and catalog together while retaining compatible snapshot readers.

Verify runtime limits, database pooling, backups and restore procedures before release. Monitor aggregate latency, failures, budget utilization and email status. Keep an independent intake kill switch.

## 18. Bounding LLM cost and latency

Proposed starting limits are one call per submission, a 4,096-token total input ceiling including schema and instructions, 2,048 output tokens and an 8-second upstream deadline within a 10-second handler target. Confirm tokenizer accuracy, reasoning limits, billing and timeout behavior for the selected model before enabling it. Enforce the input bound before dispatch. Reject oversized descriptions or suggest manual rows. Truncated JSON fails validation.

For a fixed worst-case reservation B, floor(5,000,000 / B) calls fit if each consumes its full bound. Verified lower costs may free capacity. No guaranteed daily AI volume is assumed. Manual calculations, report reads and emails consume no LLM tokens.

## 19. Future scaling to 10,000 reports per day

Defer extensive load testing, advanced mail delivery and complex retention automation until after the six-day MVP.

- Introduce a transactional mail outbox keyed by lead reference and delivery key. Use an authenticated scheduled worker, bounded batches, row locks, expiring leases and capped backoff. Verify delivery idempotency before retrying ambiguous sends.
- Automate retention with scheduled, bounded deletion batches, audit counts and failure alerts. Keep read-time expiry and revocation checks.
- Exercise burst, sustained and failure scenarios with mocked external providers before scaling.

10,000 creations per day average about 0.116 per second. A proposed 100× burst test would exercise roughly 12 creations per second plus separate read and social-preview traffic. Test sustained and burst behavior before sizing services.

Keep handlers stateless, load the versioned catalog locally, bound plan enumeration and pool database connections. Avoid a Cartesian product across independent rows. For shared tariff tiers, reprice affected groups and label any bounded search as best evaluated. Preserve no-store and check expiry and revocation on each read. Never cache private responses publicly.

At 90 days of retention, publishing every report would retain about 900,000 public snapshots. Measure snapshot sizes, index overhead, egress and mail throughput. Scale workers by queue age. The budget row serializes only paid admissions and settlements. Keep network calls outside transactions. The daily cap may force most users onto manual intake.

## 20. Trade-offs and release decisions

| Decision | Benefit and cost |
| --- | --- |
| One modular application | Simple deployment and shared contracts. Extract workers only when queue metrics justify it. |
| Reviewed static catalog | Reproducible estimates with a maintenance burden. Assign review dates and suppress stale recommendations. |
| Conservative eligibility | Fewer speculative savings. Real workloads may benefit more after measured cache and routing data are available. |
| Local drafts and anonymous sharing | Low friction with limited recovery across devices. Anyone with a shared link can view its approved contents. |
| Strict budget enforcement | Protects the cap at the expense of AI availability during outages and uncertain billing. |
| Immutable snapshots | Stable shared results can age. Display calculation date and catalog version prominently. |

Before launch, resolve model and benchmark coverage, provider billing bounds, Meterline eligibility, contact retention and service quotas. Treat these as review decisions. This document authorizes no implementation or deployment.