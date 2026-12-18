# TokenWise automated tests

## Running the suite

Use Node.js 22.16 (the version tested here) and npm. Run `npm ci` to install the locked dependencies on a fresh checkout. Once installed, tests run offline without credentials, storage, a browser, Supabase or live model calls.

| Command | Purpose |
| --- | --- |
| `npm test` | Run all Vitest tests once and return a process exit code |
| `npm run test:watch` | Watch for edits during development |
| `npm test -- tests/unit/processing.test.ts` | Run one test file |
| `npx tsc --noEmit` | Check TypeScript separately from test execution |

## Layout and fixtures

Vitest runs in Node. The alias in `vitest.config.ts` resolves `@/` to `src/` as in `tsconfig.json`. Tests exercise the real validation and pricing modules. Shared workloads in `tests/fixtures/workloads.ts` use the reviewed 2026-12-15-r2 catalog and explicitly evaluate on 2026-12-15 unless testing another date. No fixture reads the clock.

| Files in `tests/unit/` | Checks |
| --- | --- |
| `money.test.ts` | Unsigned arithmetic, signed savings, rational percentages, display rounding and allocation |
| `workloads.test.ts`, `catalog.test.ts` | Schema limits, opt-in, provider consistency, benchmark scope, effort, pricing periods and batch limits |
| `baseline.test.ts` | Monthly totals, partial availability, date validation, context bands and extreme volumes |
| `synthetic-pricing.test.ts` | Isolated module replacements for missing rates, effective dates, units, unsupported combinations and zero prices |
| `replacement.test.ts`, `routing.test.ts` | Evidence restrictions, fallback, reviewed splits, conditional legs, bounded search and deterministic ranking |
| `processing.test.ts` | Standalone and joint cache and batch charges |
| `conservation.test.ts` | Independent billing checks on all plans from six deterministic workloads |
| `attribution.test.ts`, `commitment.test.ts` | Period-matched losses, five-stage reconciliation and hypothetical commitment |

Synthetic cases replace specific exports for a single test. Cleanup clears the module mocks and cache. Production rates and evidence stay unchanged. When updating a catalog, check expected amounts against the pricing register and evidence before changing fixtures. Investigate reductions in plan discovery before changing the regression floor.

## Financial reference cases

- Astra costs $3,200. Adding Carbon yields $19,200. DeepSeek expands this to $19,431–$19,662. Adding Mistral retains that priced subtotal and includes its usage in the 800,000 requests, 2.05 billion input tokens and 650 million output tokens.
- Four Astra requests cost $0.081536 before adjustments. A 1,024-token prefix yields a conditional $0.0700672 with paired reuse. With half the traffic batched, the verified joint tariffs yield $0.0525504.
- On the $3,200 workload, half and full batch cost $2,400 and $1,600. A reviewed general-chat replacement costs $1,200. The hypothetical commitment takes those residual amounts down by 20% once. For the unchanged DeepSeek range of $231–$462, the final range is $184.80–$369.60.

### Preventing double counting

For each destination and processing group, the invariant test counts ordinary input, reads, writes and output. It checks the sum of requests and floors the batch share independently. A test-only parser converts exact decimal strings into integer units of 10^-18 USD. It rejects excess precision. The test multiplies each token count by the matching tariff and compares the sum against expenditure scaled by one million. It checks each period independently and reconciles signed savings with the unchanged price.

The first four waterfall steps measure marginal opportunities. A replacement can earn credit even when batch alone wins. The fifth step discounts only the selected qualified or unchanged expenditure. Conditional trials and unpriced rows cannot increase qualified savings. Tests also check repeated execution and JSON round trips.

## AI intake boundary

`tests/unit/intake.test.ts` exercises the exported POST handler, injected admission guards and mocked Gemini transport. Fetch is stubbed before each test. Tests cover streamed limits and cancellation, content types, validation, disabled and unguarded dispatch, strict draft parsing, provenance, prompt separation, safe errors and timeout handling. Run `npm test -- tests/unit/intake.test.ts` for these checks. No real credentials or external services are used.

### AI response validation and assignment mapping

Run `npm test -- tests/unit/intake-schema.test.ts tests/unit/intake-provider.test.ts tests/unit/intake.test.ts tests/unit/prompt.test.ts` for the offline intake checks.

| Assignment check | Permanent test and expected outcome |
| --- | --- |
| A · Architecture test 6 | `intake-provider.test.ts` test A passes a partial, multipart response through the handler and Gemini adapter with mocked fetch. The server preserves inferred and missing fields, requires review and returns neither calculation-ready rows nor calculation-ready values. |
| B · Architecture test 7 | The same file's test B mixes valid and invalid rows. A wrong type, negative count, unsupported task, invalid inference, financial field, quality score or supplied warning rejects the entire response with a sanitized 502. |

The transport suite also checks broken UTF-8, envelope and extraction limits, repeated keys, exponent underflow, rounding, conflicting candidates, incomplete generation, tool parts and Markdown wrappers. Only fetch and admission are simulated on this path. Production guard denial is covered separately in `intake.test.ts`.

`intake-schema.test.ts` checks required nullable fields and enums in generated JSON Schema, direct Zod rejection of nonfinite numbers and coercion, strict metadata boundaries, exhaustive provenance, warning limits and review gating. It tests overlapping labels at 20 rows, overflow, swapped identities, shared counts, incomplete rows, context limits and alternative-host restrictions. `prompt.test.ts` replays the authored examples and checks grouped, abbreviated, conflicting, approximate and derived quantities. These tests establish local validation behavior only.

### Review and manual fallback

Run `npm test -- tests/unit/intake-review.test.ts tests/unit/intake-fallback.test.ts` to check the browser-side logic in Node. Review tests cover provenance, atomic import, unique IDs, opt-in, confirmation invalidation and stale responses. Fallback tests use the actual error envelope factory and mocked fetch to exercise safe message selection, unknown codes, malformed bodies, throttling, daily exhaustion, Retry-After dates and seconds, duplicate submission, cancellation and a stalled body. Fake timers verify the client deadline and absence of automatic retries. The manual estimator fixture runs after network failure without additional fetch calls.

For production browser regression, test the real unavailable endpoint separately from controlled browser responses. Check keyboard focus, retained drafts, cooldowns, switching during extraction, review confirmation and manual calculation at 320, 390, 768 and 1280 CSS pixels. No successful mock demonstrates live extraction quality.

### Results dashboard

Run `npm test -- tests/unit/dashboard.test.ts` to check the transformation from engine output to dashboard values. The reference case starts at $3,200 and selects a $1,200 qualified plan. The additional hypothetical $240 discount leaves $960 and total estimated savings of $2,240 (70%), or $26,880 over twelve identical months.

The suite checks matched periods, signed marginal steps, exact charge totals, partial coverage, excluded trials, strict messaging boundaries, stale snapshots, sub-cent and extreme values. Zero spend and a cost increase use synthetic presentation fixtures without changing catalog data. Browser checks should also exercise scenario controls, keyboard focus, chart geometry and the exact text alternatives on narrow screens.

### Recommendation regression coverage

Run `npm test -- tests/unit/recommendations.test.ts` to check the three-model cap, stable ties, repeated assignments, floor changes, conditional isolation, overlapping batch and replacement scenarios, workload scoping and snapshot invalidation. The reference replacement saves $2,000 before a separate $240 hypothetical discount. Synthetic plan costs exercise matched-period comparisons, zero benefits and sub-cent differences without changing the catalog. Production browser checks should also expand evidence by keyboard, switch pricing scenarios and confirm that edits clear the shortlist.

### Database foundation

Run `npm test -- tests/unit/database.test.ts` offline. The suite checks URL and secret validation, lazy server initialization, a mocked SDK HEAD request, sanitized failures, exact engine serialization, nested public field rejection and continued manual calculation and AI guard denial. Vitest stubs the Next.js server-only marker. The production build checks module boundaries separately.

On an **empty disposable** PostgreSQL database with Supabase roles, apply the foundation migration and run [tests/integration/database.sql](tests/integration/database.sql) as the migration owner. The script uses fixtures, temporary grants and role switches inside a transaction ending in rollback. Use a dedicated session, stop on the first error and roll back if interrupted. Never run it against live data. With psql connected to the disposable database, use `psql -X -v ON_ERROR_STOP=1 -f tests/integration/database.sql`.

The SQL checks cover all six tables, client ACLs, absence of permissive policies, role-based reads and writes, exact spend bounds, alert deduplication, owner expiry, replay keys, duplicate reservations, UTC dispatch and accounting constraints. A read-only inspection in the dashboard should return six rows with RLS enabled and both access flags false.

```sql
select relname, relrowsecurity,
  has_any_column_privilege('anon', oid, 'SELECT,INSERT,UPDATE') as anon_access,
  has_any_column_privilege('authenticated', oid, 'SELECT,INSERT,UPDATE') as user_access
from pg_class where relnamespace = 'public'::regnamespace
and relname in ('estimates','public_reports','leads','request_keys','budget_days','intake_reservations');
```

Local verification used PGlite 0.6.3 (embedded PostgreSQL 19) with stand-in anon, authenticated and BYPASSRLS service_role roles and permissive initial default grants. This exercises real PostgreSQL semantics in one session. It does not verify hosted Supabase defaults, PostgREST exposure, secret connectivity or concurrent accounting. Repeat on a disposable hosted project and use the README probe. See the Task 27 section for native PostgreSQL concurrency checks.

## Lead capture verification

Run `npm test -- tests/unit/leads.test.ts` offline. The [private API contract](README.md#private-lead-capture) requires same-origin JSON, an Idempotency-Key, reviewed workloads, email and purpose-matched consent. Tests exercise both classifications, invalid fields, stream limits, duplicate JSON keys, forged prices and associations, replay, payload conflicts, sanitized failures, the mocked RPC transport and the production write gate. No response may contain contacts or claim email delivery.

On the empty disposable database above, apply `supabase/migrations/20261217090000_capture_lead.sql` once after the foundation. Run `psql -X -v ON_ERROR_STOP=1 -f tests/integration/leads.sql` as migration owner. The rollback script checks role permissions, exact spend, versioned consent, no delivery, replay, conflicts, independent inquiries, normalized active alerts and failed-write rollback. Never run fixtures on the configured live project.

PGlite verifies one session only. Before release race independent connections on identical keys, conflicting payloads and the same normalized alert address under distinct keys. Check one committed record and no orphan estimates. Repeat through disposable PostgREST. Public writes stay closed pending release review. Test Task 24 delivery and Task 25 ownership and sharing consent independently.

For production browser checks intercept /api/leads with controlled responses at 320, 390, 768 and 1280 px. Check both forms, email and consent validity, keyboard submission, duplicate prevention, retry key reuse, 422 and 503 recovery, generic confirmation, preserved results, storage privacy, overflow and console errors. Mocked acceptance proves no hosted persistence.

## Report email verification

Run `npm test -- tests/unit/email.test.ts` with mock transport and repository only. The tests cover configuration, origin and slug safety, HTML escaping, financial precision and coverage, provider rejection, cancellation, uncertain outcomes, replay, failed finalization and the closed production gate. No API key or live provider is needed.

Apply all three migrations in order on the empty disposable PostgreSQL instance. Run `psql -X -v ON_ERROR_STOP=1 -f tests/integration/email.sql` as migration owner in addition to the foundation and lead scripts. The email script rolls back fixtures and checks ACLs, absent links, invalid consent, revoked reports, unique dispatch identity, lifecycle constraints, replay, rollback and lead preservation. Never use customer data or a live project.

PGlite exercises a single session. Mocked overlapping calls cannot prove database concurrency. Before activation, race two connections claiming one pending lead and require one claimed payload, one status-only response and one persisted dispatch. Verify the losing claim recovers after winner rollback. Test hosted PostgREST separately on a disposable project.

For browser regression use production builds with mocked lead responses at 320, 390, 768 and 1280 px. Check keyboard focus, saved results, default no-email confirmation, pending, failed, unknown and provider acceptance without inbox claims. These future status fixtures do not represent live publication. Follow the [operator instructions](README.md#transactional-report-email) before any separately authorized live test.

## Shareable report checks

Run `npm test -- tests/unit/reports.test.ts` offline. Fixtures cover recalculation, token digests, forged input rejection, nested privacy, exact matched and partial projections, unavailable results, consent, conflicts, replay, public read failures, email isolation and production denial.

Apply all four migrations in timestamp order to an empty disposable database. Run `psql -X -v ON_ERROR_STOP=1 -f tests/integration/reports.sql` as migration owner alongside the three earlier scripts. The rollback script uses minimal SQL envelopes for ACL, owner mismatch, consent digest, expiry, atomic lead failure, duplicate publication, restricted reads, email claim and revocation checks. Never run fixtures on live data. Single-session PGlite does not prove concurrent locking. Before activation race separate connections on one estimate and verify one slug, one requested lead, one dispatch and no successful reads after committed revocation.

Build and run locally with dummy credentials and intercepted RPC responses. At 320, 390, 768 and 1280 px verify privacy preview, consent, optional email, failed and repeated publication, copy, revocation and edit invalidation. Use a mixed partial and variable fixture. Inspect anonymous HTML for seeded secrets and private field names, noindex and no-store. Simulate expired and revoked records as missing reads. Retest the estimator, lead form, recommendations, AI review and fallback. No hosted writes, inference or email are needed.

### Task 25 verification record

The offline suite passed 267 tests across 23 files, including 21 report cases. All four rollback scripts passed after applying all four migrations to disposable single-session PGlite. An additional local check used the engine's partial DeepSeek and Mistral preview with a minimal private SQL envelope. Eight saves generated distinct slugs, preserved exact JSON amounts and digest, returned sending on claim replay and stopped serving the report after revocation. Recording an unknown outcome after revocation succeeded without a provider call.

Headless Chrome exercised the production build at 320, 390, 768 and 1280 px using temporary browser request mocks and a server-side read RPC fixture. Checks covered manual calculation, recommendations, mixed pricing, partial subtotals, unchecked consent, separate email opt-in, failed publication and retry with the same key, clipboard contents, revocation, stale preview removal, price alert submission, AI review and manual fallback. Invalid links and two missing RPC responses representing expiry and revocation showed the unavailable page. The public HTML omitted seeded private values and included noindex. The response used no-store. No horizontal overflow, console errors or uncaught runtime errors were observed at the checked states. SQL exercised actual expiry and revocation separately. Browser mocks do not verify hosted publication, live provider behavior or multi-connection races.

## Task 26 social previews

Run `npm test -- tests/unit/social.test.ts` for the offline report image suite. The 19 cases include snapshot and digest validation, fixed and matched pricing, partial coverage, zero denominators, very small and large values, origin rejection, generic failures and PNG generation followed by revocation. Task 26 ended with 286 tests.

For local production verification, build with `npm run build`. Start Next on loopback with dummy Supabase settings and a Node preload that intercepts only read_report, rejects other external requests and returns a fixture as { snapshot: view, digest: hash } from project(privateSnapshot(...)). Use a synthetic HTTPS APP_BASE_URL. Do not use hosted credentials. Request the report with a Twitterbot user agent and fetch its /opengraph-image route directly. Check the HTML head for the configured origin, PNG dimensions, alt text, noindex, no-referrer and summary_large_image. Repeat with a forged forwarded host and with a production HTTP localhost origin. The latter must yield no image tags.

Check the PNG signature, IHDR dimensions, image/png and no-store headers. Inspect the card for clipping and compare values to the fixture. Return null on the next read of the same slug to simulate revocation. Also try missing or expired records, a nested private key, a thrown database error and malformed slugs. Require generic 404s with no image links or financial data. Expect one RPC per valid-format HTML request and another per image request, with none for malformed slugs.

Local production checks used controlled RPC fixtures and actual Next.js responses. Visual checks covered a fixed estimate, a partial off-peak and peak pair, zero spend and very large amounts. This does not test a hosted CDN or social platform cache.

## Task 27 admission verification

Run `npm test -- tests/unit/admission.test.ts tests/unit/budget.test.ts` offline. Fixtures exercise production flags, IP canonicalization, forged headers, route quotas, TTL propagation, email admission after commit, outage handling, exact cost bounds, missing and expired model evidence, dispatch ordering, usage reconciliation, rollover, ambiguous failure and shutdown. The full suite includes the 286 earlier cases.

For SQL-only verification, apply all six migrations in order to an empty disposable cluster with the three Supabase roles and run every tests/integration/*.sql script as migration owner. The budget script checks privileges, RLS, transaction rollback, the exact 5,000,000 ceiling, one micro-USD excess, duplicate transitions, prior-day release, unknown charges and persistent shutdown. Never run these fixtures on hosted data.

For the optional local integration runners, use a separate temporary tool directory with pg and fengari installed there. Supply a PostgreSQL bin directory containing initdb and pg_ctl. Run from the repository root with these commands, replacing both placeholders.

```text
node tests/integration/limiter.mjs <tool-directory>
node tests/integration/budget-race.mjs <tool-directory> <postgres-bin-directory>
```

The Lua runner executes the actual script with simulated Redis commands and checks the longest TTL and all-or-none denial. It does not exercise a live Upstash service. The database runner initializes a fresh SCRAM-protected cluster on 127.0.0.1 port 48527, runs all migrations and SQL fixtures and stops it. Use a non-root account with that port available. It leaves disposable files in the printed temporary directory. PostgreSQL 19 with 16 independent connections accepted ten of sixteen simultaneous 500,000 micro-USD requests. One dispatch and one settlement won their respective races. The remaining capacity admitted one duplicate-key winner. A subsequent excess charge persisted a shutdown across transactions. Single-session PGlite also passed all SQL scripts.

Local production checks used dummy secrets, isolated intercepted Upstash and Supabase responses and simulated direct ingress. Estimate, publish, revoke and lead HTTP requests returned 429 with Retry-After 317 on denial, 503 on outage and 200/201 on acceptance. Optional email stayed disabled. A separate injected unit fixture exercised recipient denial. The static JS scan and sampled responses showed no tested server secrets. Chrome at 390 and 1280 px exercised controlled intake cooldown, budget exhaustion, infrastructure failure, manual fallback, estimator, leads and report sharing. AI error responses were simulated in the browser. Real report HTML and PNG rendering used mocked public reads. Verify deployed ingress, edge limits, Upstash behavior, hosted RPC exposure and provider billing separately before release.

## Task 28 release verification

The offline suite passed 347 tests across 27 files, including all 332 earlier cases. The production build, lint, TypeScript and whitespace checks passed. No live Gemini, Resend or hosted database calls were part of these checks.

Run the native budget-race runner above for all six migrations and six rollback scripts, including revocation.sql. It now also invokes report-race.mjs. PostgreSQL 19 with 16 connections produced one publication, one associated lead with matching complete spend bounds and one claim. The other 15 claim attempts saw sending. Concurrent retries and revocations ended with no public read or republication. The original dispatch could still record unknown. The rollback cases cover permissions, legacy owners, rejected digest changes, bad consent data, expired and deleted estimates, public expiry, idempotency and partial spending fields. Single-session PGlite passed separately.

For a repeatable two-session UI regression, build locally, start Next on 127.0.0.1 port 38128 with activation disabled, and install playwright-core in an isolated tool directory. Use an installed Chromium browser. The script intercepts API traffic and clipboard writes, closes the publisher context and accepts only the management code from the new session.

```text
npm run build
npm run start -- -H 127.0.0.1 -p 38128
node tests/integration/revocation-browser.mjs <tool-directory> <browser-executable>
```

A broader temporary harness ran the production UI in headless Chrome and Edge at 320, 390, 768 and 1280 px. Both use Chromium. It intercepted mutations, passed estimate, report and lead requests through the real handlers with disposable PGlite RPCs, and supplied stored public reads to the production HTML and image routes. Admission and transport failures were injected separately. The clipboard was simulated. No horizontal overflow appeared in sampled states. Keyboard opening, consent validation and manual fallback worked. This was a functional check, without formal accessibility certification.

| Journey | Local result |
| --- | --- |
| A | Multiple rows, reload, input checks, calculations, charts and recommendations passed. |
| B | At 320 px on both browsers, normalized fixture output with inferred and missing fields required edits and explicit import before calculation. |
| C | At 320 px on both browsers, timeout, invalid output, rate limit, budget exhaustion and safeguards outage displayed feedback and allowed manual fallback. |
| D | Preview consent, copied link and code, duplicate publication, independent public view, private sentinel exclusion and PNG signature passed. |
| E | After publisher close and private deletion, bad proof failed, valid proof and repeat succeeded, HTML became unavailable and PNG returned 404. |
| F | Both CTA branches, consent, simulated throttling, retry and duplicate submission passed. Handler tests cover invalid input. |
| G | Simulated accepted, failed and unknown outcomes preserved the report and suppressed duplicate sends. Protected route tests separately exercise Redis admission, recipient binding, Resend transport and finish with mocked dependencies. |
| H | Production HTTP checks covered disabled gates, origin rejection and generic no-store 404s for corrupt and failed reads. Handler, admission and SQL tests covered invalid ownership, forged headers, missing Redis, outages and cross-report credentials. |

release.test.ts compares the dashboard with the serialized projection, public component, social card inputs and email for complete, multi-row, variable and partial results. Existing social and dashboard tests cover zero denominators. Unavailable-only inputs produce no public projection. The tests do not reprice historical reports.

## Remaining coverage

The suite validates the pinned catalog and financial assumptions. It cannot verify live pricing, real cache hits, model quality on customer traffic or commercial commitment eligibility. Browser and PostgreSQL checks run separately from Vitest. Verify production ingress, CDN, hosted privileges and external integrations before activation.

Live extraction accuracy, distributed hosted failure modes and account-level billing remain unverified.
