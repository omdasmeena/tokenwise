# TokenWise automated tests

## Running the suite

Use Node.js 22.16 (the version tested here) and npm. Run `npm ci` to install the locked dependencies on a fresh checkout. Once installed, tests run offline without credentials, storage, a browser, Supabase or live model calls.

| Command | Purpose |
| --- | --- |
| `npm test` | Run all Vitest tests once and return a process exit code |
| `npm run test:watch` | Watch for edits during development |
| `npm test -- tests/unit/processing.test.ts` | Run one test file |
| `npx tsc --noEmit` | Check TypeScript separately from test execution |

## Continuous integration

The [workflow](.github/workflows/ci.yml) runs the [local reproduction sequence](README.md#continuous-integration) in order on Ubuntu 24.04. Checkout does not persist Git credentials. The job has only contents read permission. Actions are pinned to release commits. Recheck each upstream tag and commit when updating pins. The cache covers npm downloads only. The ignored next-env.d.ts and .next/types are generated with `npx next typegen` so a clean checkout checks route declarations and layout props before the build.

Public mutations, Vercel proxy trust, AI intake and report email are explicitly false. Keep application secrets and environment files out of CI. Tests simulate provider responses and isolated configurations in memory. The standard `pull_request` event runs without a privileged target workflow. No deployment step or artifact upload is configured.

- **Automatic checks** include locked installation, ESLint, Next type generation, TypeScript, all Vitest files under tests matching the configured .test.ts pattern and a production build. The Task 33 local reference is 351 passing cases across 28 files. The count can grow without editing the workflow.
- **Manual release checks** use the Task 27 and 28 instructions below for disposable native PostgreSQL, six migration and SQL suites, concurrency races, simulated Lua and browser revocation. PGlite is a separate serial check. Even the lightweight Lua fixture requires Fengari outside the application lockfile. Keep those tools separate until a reproducible integration toolchain is maintained. Recheck the revised Lua on isolated real Redis. Verify hosted grants, proxy identity, edge rules, CDN revocation, approved AI billing and sender delivery separately.
- **Failure handling** stops execution on the first error. Inspect the failing step, reproduce from a fresh checkout and rerun after correcting the cause. A superseded run is cancelled. For installation failures check registry access and lockfile consistency. For font errors check HTTPS access to fonts.googleapis.com and fonts.gstatic.com. Keep the production build mandatory. Never supply production credentials to resolve a test failure.

Local validation used a clean Windows x64 Git export of f65e1d7 with Node 22.16.0 and npm 10.9.2, without .env.local or cached Next output. The npm install reported ESLint peer warnings. Review development dependency advisories separately with npm audit. The first hosted result is recorded in the dependency audit below.

## Task 33.1 dependency security audit

On 2026-12-19, npm reported four affected package entries (two critical, one high, one moderate). The underlying records contain 15 distinct GitHub advisories (two critical, four high, eight moderate, one low). Count each GHSA once even when both Vitest and its mocker are listed. npm groups findings by package and propagates dependency risks. The table gives the ranges for the installed major lines and their first fixes.

| GitHub advisory | Severity | Package | Affected range | Fixed | Exposure |
| --- | --- | --- | --- | --- | --- |
| [GHSA-5xrq-8626-4rwp](https://github.com/advisories/GHSA-5xrq-8626-4rwp) | Critical | vitest | `>=4.0.0 <4.1.0` | 4.1.0 | UI server file access and execution |
| [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) | Moderate | vitest and @vitest/mocker | `>=2.1.0 <4.1.11` | 4.1.11 | Redirect mock file read |
| [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) | Moderate | @vitest/mocker | `>=2.1.0-beta.7 <4.1.12` | 4.1.12 | Manual mock registration injection |
| [GHSA-mw96-cpmx-2vgc](https://github.com/advisories/GHSA-mw96-cpmx-2vgc) | High | rollup | `>=4.0.0 <4.59.0` | 4.59.0 | Output path traversal during file writes |
| [GHSA-4w7w-66w2-5vf9](https://github.com/advisories/GHSA-4w7w-66w2-5vf9) | Moderate | vite | `>=7.0.0 <=7.3.1` | 7.3.2 | Optimized dependency source maps |
| [GHSA-v2wj-q39q-566r](https://github.com/advisories/GHSA-v2wj-q39q-566r) | High | vite | `>=7.1.0 <=7.3.1` | 7.3.2 | Query-based file deny bypass |
| [GHSA-p9ff-h696-f583](https://github.com/advisories/GHSA-p9ff-h696-f583) | High | vite | `>=7.0.0 <=7.3.1` | 7.3.2 | Dev server WebSocket file access |
| [GHSA-v6wh-96g9-6wx3](https://github.com/advisories/GHSA-v6wh-96g9-6wx3) | Moderate | vite | `>=7.0.0 <=7.3.4` | 7.3.5 | Windows editor launch and NTLM disclosure |
| [GHSA-fx2h-pf6j-xcff](https://github.com/advisories/GHSA-fx2h-pf6j-xcff) | Moderate | vite | `>=7.0.0 <=7.3.4` | 7.3.5 | Windows alternate path file access |
| [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) | Moderate | vite | `>=7.0.0 <=7.3.6` | 7.3.7 | Windows editor command escaping |
| [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) | Moderate | vite | `>=7.0.0 <=7.3.6` | 7.3.7 | Editor argument interpretation |
| [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) | High | vite | `>=7.0.0 <=7.3.6` | 7.3.7 | Windows editor file check bypass |
| [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) | Low | vite | `>=7.0.0 <=7.3.6` | 7.3.7 | Custom middleware cross-origin script execution |
| [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) | Moderate | vite | `>=7.0.0 <=7.3.6` | 7.3.7 | Non-Windows file allowlist bypass |
| [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) | Critical | vite | `>=7.0.0 <7.3.8` | 7.3.8 | Network-exposed development server execution |

### Decision and exposure

Only one direct devDependency changed. Vitest 4.0.15 became 4.1.12, the first 4.x release bringing the patched @vitest/mocker 4.1.12 (previously 4.0.15). The lockfile selects Vite 7.3.8 over 7.2.7 and its Rollup dependency 4.59.0 over 4.53.3. Both remain transitive. Vitest's Vite range accepts 7.x and Vite's Rollup range accepts 4.59.0. No overrides, audit exclusions or forced fixes. Vite requires updated esbuild binaries. Vitest's assertion library requires @standard-schema/spec 1.1.0, also compatible with Redux Toolkit. npm regenerated optional platform entries. Direct runtime requirements are unchanged.

- **Local development.** The app runs Next.js. Vitest uses Vite for transforms, with Node tests and no configured browser mocks, UI server, custom Vite middleware or exposed API. The server and editor advisories require reachable tooling or specific editor interactions. Windows-specific paths matter on developer machines. Keep watch sessions private. Never run untrusted changes alongside credentials.
- **CI.** The job executes repository code once with vitest run on Ubuntu. No editor or listening UI is requested. Rollup output writes would require an affected build path with untrusted output names. The app builds with Next.js Turbopack. No such output path was identified. Keep untrusted jobs isolated and without application secrets.
- **Production.** The four packages are outside the production dependency tree. No deployed testing server is intended. Review changes to deployment packaging or build scripts separately.

### Verification

Reproduce with `npm ci`, `npm ls vitest vite rollup @vitest/mocker`, `npm audit --json` and `npm audit --omit=dev --json`. Run the [CI sequence](README.md#continuous-integration). Use `npm outdated` for maintenance planning. Available newer majors alone do not justify upgrading them during a targeted patch.

The full audit fell from four affected packages to zero. The production-only audit remained at zero. Audit results reflect the registry at check time and do not establish absence of unknown vulnerabilities. npm 10.9.2 encountered an internal peer resolution error when generating the update. npm 11 resolved the lockfile in isolation. A clean install with npm 10.9.2 succeeded without special peer flags. Pre-existing ESLint plugin peer warnings remain.

A fresh Windows x64 export with Node 22.16.0, no .env.local, no provider credentials and all four activation flags false passed lint, Next type generation, TypeScript 5.9.3, 351 tests in 28 files in one terminating run, and the Next.js 16.5.1 production build. The existing alias, Node environment and CI commands required no changes. The [hosted CI run](https://github.com/omdasmeena/tokenwise/actions/runs/50467873656) passed on 765975e before these changes. Hosted verification of the new lockfile is pending.

## Task 35.2 production security checks

Baseline 85a5ca6. The changes below were verified on a local production build. A separate public GET
of the hosted homepage returned 200 with HSTS, without the five new policy headers or canonical link.
No deployment or hosted activation was performed.

### Reproduction

Use a clean checkout without production credentials or operator tokens. Keep PUBLIC_MUTATIONS_ENABLED,
TRUST_VERCEL_PROXY, REPORT_EMAIL_ENABLED and AI_INTAKE_ENABLED false. Run:

```sh
npm test
npm run lint
npx next typegen
npx tsc --noEmit
npm audit
git diff --check
npm run build
npx next start -H 127.0.0.1 -p 38134
```

In another shell run `node tests/integration/security-headers.mjs`. It targets loopback only.
Use no database credentials or an isolated read stub. The test sends synthetic disabled requests
and checks a fresh unavailable slug. Verify both incorrect-origin 403 and disabled 503 responses.
The API smoke test omits Origin for disabled cases. A browser on 127.0.0.1 may receive 403 when
Next internally uses localhost. Using localhost for the browser produced the intended 503.

### Results

- 354 tests across 29 files passed, including the original 351. Lint, route types, TypeScript,
  production build, audit (zero findings) and whitespace checks passed. The build and local server
  used empty mail and development token settings. No dependency updates.
- Production responses have nosniff, DENY, a device Permissions Policy and an enforced CSP.
  The homepage has strict-origin-when-cross-origin and the fixed HTTPS canonical. API responses
  and both report routes have no-referrer. The disabled API and unavailable report responses retain
  no-store. HTML carried noindex and the unavailable PNG route supplied X-Robots-Tag.
- Headless Chrome 159.0.8154.108 and Edge 159.0.4402.55 at 390 and 1280 px, both Blink, exercised
  landing hydration, keyboard navigation, disabled intake feedback, multiple workloads, dynamic
  charts, pricing changes, unavailable estimates and public reports. Local fonts loaded. A temporary
  Playwright listener attached before navigation caught a Zod eval capability probe on the first
  build. Enabling client jitless mode eliminated it. The final matrix recorded zero CSP events,
  page errors or unexpected console errors. Disabled API and missing resource HTTP errors are expected.
- A separate temporary fixture harness exercised local PostgreSQL migrations, mocked adapters,
  intercepted publication and revocation, social images and independent browser sessions at
  320 and 390 px in both browsers. A synthetic public report and PNG returned 200 with no-store,
  then 404 with no-store after revocation. No hosted writes, mail or inference. Follow the
  [isolated rehearsal](README.md#isolated-verification-and-release-gates) for the release check.
- [Verification SQL](supabase/verify-production.sql) ran on fresh PGlite with six migrations.
  Seven app tables, one service_role column grant, ten server RPCs and a trigger helper were found.
  No open reservations on the empty fixture. Hosted grants, usage and balances remain unverified.
- No production alias, CDN, ingress, firewall or provider settings were changed. Repeat checks
  through the authorized edge after deployment. The inline script and style allowances remain a
  CSP limitation. Additional scripts, analytics or injected deployment tools require retesting.

## Task 34 accessibility and mobile performance

### Scope and reproduction

Local checks passed with 351 tests in 28 files, clean lint, type generation, TypeScript, build and both audits.
Use WCAG 2.2 AA as a reference. This is local regression evidence, not certification.
Use a clean checkout with all four activation flags false, no provider credentials and no production data.
Run `npm ci`, `npm test`, `npm run lint`, `npx next typegen`, `npx tsc --noEmit`, `npm run build`,
`npm audit`, `npm audit --omit=dev` and `git diff --check`. Serve with
`npx next start -H 127.0.0.1 -p 38128`. In a second shell run

```sh
npx --yes lighthouse@12.8.2 http://127.0.0.1:38128/ --only-categories=performance,accessibility,best-practices,seo --chrome-flags="--headless" --output=json --output-path=../mobile.json
node tests/integration/revocation-browser.mjs <external-playwright-core-directory> <chrome-executable>
```

Replace the two placeholders with local paths. Keep reports outside Git. Repeat mobile audits three times
per build with fresh storage. For a public page, substitute a loopback URL backed by a synthetic snapshot.
The measurement harness supplied a digest-checked partial DeepSeek and Mistral report through a local read stub.
A random slug alone tests the unavailable page. The temporary harness and generated fixture are external to the repo.

### Browser checks

Headless Chrome 159.0.8154.108 and Edge 159.0.4402.55 on Windows, both Blink, driven via Playwright.
Both passed at 320, 360, 375, 390, 414, 768, 1024, 1280 and 1440 CSS px wide by 840 high.
Also tested 844 x 390 landscape and 320 x 740, including long catalog choices and a 200% root font
size stress check. No horizontal document overflow at sampled checkpoints or uncaught page errors were observed.
These are viewport simulations. They do not establish physical touch behavior or every browser zoom setting.

- Check skip link, help disclosure and Escape, Tab to primary link, Enter to estimator, AI and manual switch,
  add and remove with Enter, row heading focus and keyboard calculation with focus on the results heading.
  Check links in the validation summary against the corresponding field descriptions.
- Calculate OpenAI GPT-6.3 Astra chat, then add DeepSeek V4 Pro with 9,007,199,254,740,991 requests
  and a 100-character unbroken name plus Mistral Large 4. Check partial disclosure, switch to peak pricing,
  then remove the priced rows and check unavailable totals. Review chart text, recommendations, lead controls,
  the isolated public report and an invalid slug.
- At 320 and 390 use isolated API fixtures, local in-memory PostgreSQL and a clipboard stub. Check persistence,
  Meterline and price-alert consent, retry feedback, preview before publication, separate email consent,
  copying, private-code isolation, public page and social image, fresh-session invalid, valid and repeated
  revocation and unavailable responses. The standalone Chrome regression also dismisses confirmation and checks focus.
  At 320 simulate missing and inferred AI values, edit and confirm import. Verify manual fallback after timeout,
  invalid output, throttling, budget exhaustion and unavailable safeguards. No live delivery or inference.
- Browser keyboard actions were scripted. No human screen-reader session, Firefox, WebKit or physical mobile
  testing. Check reading order, spoken feedback, touch and native dialogs with assistive technology before release.

### Accessibility findings

Temporary axe-core 4.14.1 in Chrome at 320 px used wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa
and best-practice tags. Run `axe.run(document, {runOnly: {type: "tag", values: tags}})` after each state settles
in a local test browser with axe injected. Keep private input and HTML out of reports.

- Before, seven rule occurrences across ten states. Results, preview and published controls each had one
  serious aria-hidden-focus violation on the donut and one moderate heading-order violation in recommendations.
  The public page had one moderate heading-order violation. Remove the decorative pie from tab order,
  retain exact text lists and number the bars to match them. Use contextual headings in preview and public views.
- After, zero reported violations in landing, manual validation, throttling, AI review, results, preview,
  published controls, public report, revocation form and unavailable report. In the first repeat scan, color contrast remained incomplete
  in results, preview and published controls. A follow-up contrast check flagged short SVG tick text for review. The tick color against white measured 7.58. Hidden states and rules outside those tags were not exhaustively checked.
- Sample sRGB ratios against white are 15.82 for body text, 5.96 for hints, 5.30 for placeholders,
  4.58 for focus and 5.02 or higher for white chart numbers. Field borders went from 1.47 to 4.16.
  Compare against 4.5 for normal text and 3 for large text and necessary control boundaries.
  Checkboxes are 24 px square. Main buttons, fields, summaries and range inputs aim for at least 44 px height.
  Native labels and linked errors, workload-specific names, wrapping values and confirmation before revocation
  supplement automated checks.

### Local Lighthouse navigation

Standard mobile Lighthouse 12.8.2 on the same Chrome installation, alternating routes.
Scores are performance, accessibility, best practices and SEO. Timing values are milliseconds rounded
to the nearest millisecond. CLS is unitless. JS is transferred script bytes, excluding later interactions.
The initial estimator is on the landing route. Populated results were checked interactively, without a navigation score.
Public reports deliberately remain noindex.

| Page | Run | P | A | BP | SEO | FCP | LCP | TBT | CLS | Speed index | JS |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| home before | 1 | 85 | 100 | 100 | 100 | 824 | 2744 | 432 | 0 | 1353 | 211253 |
| home before | 2 | 87 | 100 | 100 | 100 | 777 | 2503 | 234 | 0.149 | 777 | 211253 |
| home before | 3 | 85 | 100 | 100 | 100 | 773 | 2548 | 297 | 0.149 | 773 | 211253 |
| home before | median | 85 | 100 | 100 | 100 | 777 | 2548 | 297 | 0.149 | 777 | 211253 |
| report before | 1 | 96 | 98 | 100 | 60 | 779 | 2356 | 162 | 0 | 779 | 143850 |
| report before | 2 | 96 | 98 | 100 | 60 | 773 | 2321 | 161 | 0 | 773 | 143850 |
| report before | 3 | 96 | 98 | 100 | 60 | 775 | 2309 | 157 | 0 | 775 | 143850 |
| report before | median | 96 | 98 | 100 | 60 | 775 | 2321 | 161 | 0 | 775 | 143850 |
| home interim | 1 | 88 | 100 | 100 | 100 | 782 | 2598 | 189 | 0.148 | 957 | 205755 |
| home interim | 2 | 82 | 100 | 100 | 100 | 782 | 2563 | 368 | 0.148 | 782 | 205755 |
| home interim | 3 | 84 | 100 | 100 | 100 | 776 | 2530 | 324 | 0.148 | 776 | 205755 |
| home interim | median | 84 | 100 | 100 | 100 | 782 | 2563 | 324 | 0.148 | 782 | 205755 |
| report interim | 1 | 98 | 100 | 100 | 60 | 772 | 2260 | 88 | 0 | 772 | 143850 |
| report interim | 2 | 96 | 100 | 100 | 60 | 784 | 2237 | 188 | 0 | 784 | 143850 |
| report interim | 3 | 95 | 100 | 100 | 60 | 780 | 2316 | 215 | 0 | 780 | 143850 |
| report interim | median | 96 | 100 | 100 | 60 | 780 | 2260 | 188 | 0 | 780 | 143850 |
| home final | 1 | 94 | 100 | 100 | 100 | 793 | 2636 | 172 | 0 | 905 | 205756 |
| home final | 2 | 96 | 100 | 100 | 100 | 774 | 2450 | 156 | 0 | 774 | 205756 |
| home final | 3 | 94 | 100 | 100 | 100 | 786 | 2453 | 201 | 0 | 786 | 205756 |
| home final | median | 94 | 100 | 100 | 100 | 786 | 2453 | 172 | 0 | 786 | 205756 |
| report final | 1 | 98 | 100 | 100 | 60 | 780 | 2184 | 118 | 0 | 780 | 143850 |
| report final | 2 | 96 | 100 | 100 | 60 | 773 | 2240 | 161 | 0 | 773 | 143850 |
| report final | 3 | 98 | 100 | 100 | 60 | 776 | 2181 | 100 | 0 | 776 | 143850 |
| report final | median | 98 | 100 | 100 | 60 | 776 | 2184 | 118 | 0 | 776 | 143850 |

The interim landing median of 84 missed the 85 target. With JavaScript delayed, the draft status
wrapped Reset onto a new line after hydration at 390, 412 and 414 px, moving the card 26 px.
Giving the status a stable flex basis kept CLS at zero in all final runs. Initial landing script transfer
fell by 5,497 bytes. The final median scores exceeded 85 performance and 90 accessibility and best practices
on both pages. This small sample does not predict field performance.

The calculator keeps the deterministic engine and form available up front. Dashboard and baseline detail code
load on calculation, Recharts remains split with reserved space, validation reuses unchanged rows, and the unused
mono font preload was removed. This moves some network work to first calculation. The hero uses vector artwork.
Local performance varies with scheduling and fonts. Check real-device interaction latency, layout shifts and
deployed Lighthouse in Task 37. Task 29 remains pending.

## Task 32 release audit

On 2026-12-19, **351 tests in 28 Vitest files passed** on Windows x64 with Node 22.16.0, npm 10.9.2 and Vitest 4.0.15. No skips or todos. The starting suite had 349 cases. SQL, Lua and browser runs are separate from this count. Earlier task totals below are historical.

### Assignment traceability

The original assignment file was unavailable. This maps the supplied minimums and [architecture verification plan](ARCHITECTURE.md#16-verification-plan) to executed cases. Names are searchable in `tests/unit/<file>.test.ts`. Rows 1 through 8 alone identify eight distinct Vitest tests, including six financial and two structured-response checks.

| Requirement | File and test | Independent check |
| --- | --- | --- |
| 1. Baseline | baseline · A and B price fixed workloads at their own tariffs | 150M input × $8/M + 50M output × $40/M = $3,200. Two workloads total $19,200. |
| 2. Exact token pricing | money · per-million tariffs retain precision at zero, one and enormous volumes | One token at $0.0000000123/M costs $0.0000000000000123. |
| 3. Cache | processing · standalone caching at 1024 tokens substitutes reads and writes exactly once | $0.032768 + $0.0008192 + $0.02048 + $0.016 = $0.0700672. |
| 4. Batch | processing · three requests at 50% leave two standard requests | One batch request plus two standard costs $0.08. |
| 5. Combined strategies | processing · joint tariffs price both groups without stacking independent savings | $0.0350336 + $0.0175168 = $0.0525504. |
| 6. No double counting | attribution · core and five-stage waterfalls independently telescope in both periods | Signed marginal changes sum to the baseline less final spend. The last change is one fifth of residual spend. |
| 7. Valid extraction | intake-provider · A - partial extraction requires human review before calculation | Accept draft, preserve provenance and block calculation. |
| 8. Invalid extraction | intake-provider · B - one invalid row blocks the entire payload and financial fields never escape | Reject mixed rows, unsupported enums and financial injection. |
| Routing and ranking | routing · reviewed %i%% split keeps fractional requests with the primary, recommendations · cap four passing models at three with stable ID ties regardless of discovery order | Seven requests at 40% split into two easy and five primary. Reversing discovery preserves the top three. |
| Multi-provider totals | baseline · C keeps both DeepSeek periods and D excludes only unpriced expenditure | Partial $19,431 to $19,662 with null complete total. |
| Commitment and annualization | dashboard · replacement and commitment preserve the assignment reference case and exact charges | $1,200 × 0.8 = $960. Saving $2,240/month gives 70% and $26,880/year. |
| Presentation | release · dashboard, persisted preview, HTML, social and email scenarios agree %# | Cross-check representations against the same frozen result. See independent amounts above. |
| Conversion | dashboard · savings prompts use strict unrounded boundaries and agreement across periods | Efficient takes priority. $50 and $1,000 are standard. Disagreement suppresses the prompt. |
| Ownership and privacy | release · independent requests use only the saved capability after private state is gone, social · image is a real non-cacheable PNG and rechecks revocation | Replay, cross-report rejection, digest isolation and image denial. |
| Admission | admission · route policies propagate the actual longest TTL before any persistence | 429 with Retry-After 317 and no persistence. |
| Budget concurrency | integration/budget-race.mjs · reservation race | Ten of sixteen 500,000 micro-USD reservations fit. Six are denied. |
| Landing | landing · landing link targets a focusable estimator with visible manual input | One heading, working fragment and manual calculation control. |

### Corrections and test quality

- **Input precision.** The new leads case `lossy JSON quantities cannot become eligible lead inputs` reproduced HTTP 200 on an invalid fractional count. Strict JSON reads now compare decimal values before accepting parsed numbers. A rounded fraction or underflow fails before persistence. Exact 1e5 still works. A malformed Redis result that underflows to zero must fail closed.
- **Counter integrity.** The original Lua accepted negative counters and could reach a later invalid increment after writing an earlier key. Check all stored counter strings before writes. The expanded fixture exercises negative, fractional, zero, padded and malformed counters plus recovery and separate window exhaustion.
- **Budget timing.** The new budget case `evidence expiring during dispatch retains the full reservation without inference` advances a controlled clock during the RPC. SQL separately verifies a prior-day dispatch settles 30 of 100 micro-USD on its original day, identical replay succeeds and a conflicting amount fails. The $5 daily ceiling controls application admissions only. It cannot guarantee provider billing.
- **Defense in depth.** Extended the independent integer conservation loop to check nonnegative expenditure and strict savings for each shortlisted recommendation in both periods. Added efficient-priority and conflicting threshold assertions. The SQL privilege sweep now also checks empty definer search paths.
- **Isolation.** Parameterized boundary cases cover distinct outcomes. Retained overlapping adapter, route and SQL tests because mocked stores cannot establish locks or grants. Rendering comparisons share the production projection and need the independent price fixtures above. Tests use local stubs, restored clocks and reset stores. The shuffled run passed with seed 32. SQL races use the real UTC clock, so investigate a run straddling midnight before attributing it to concurrency.

### Reproduction and limits

Run from the repository root after the initial setup above.

```text
npm test
npm test -- --sequence.shuffle --sequence.seed=32
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

Follow the **Task 27** commands below for the isolated Lua and native database runners, and **Task 28** for the independent-session browser test. The temporary tooling used pg 8.23.1, Fengari 0.1.5 and playwright-core 1.66.1. The production build may require access to the existing Google fonts.

- Native PostgreSQL 19 passed all six migrations, six SQL scripts and 16-connection report, claim and budget races. PGlite 0.6.3 passed the same migrations and scripts serially. To repeat the latter, initialize a fresh in-memory PGlite instance, execute the role and default grant setup in budget-race.mjs, then execute each sorted migration and SQL fixture with db.exec on that instance.
- Fengari ran the actual Lua with simulated Redis commands. No local Redis server was available. Recheck the revised script against isolated real Redis before activation, including simultaneous calls, automatic expiry and eviction settings. Earlier hosted Upstash verification predates this revision.
- The Chrome revocation regression passed with intercepted API and clipboard operations. Temporary production smoke checks in Chrome and Edge at 320, 390, 768 and 1280 px covered the estimator link, manual fallback, calculation, both lead branches, overflow and unavailable-report noindex. No external provider or hosted database was exercised.
- No compatible Vitest coverage provider was installed. Node's raw V8 output lacked application source entries. No reliable percentage is available. Verify deployed origin and proxy identity, hosted grants, edge limits, CDN revocation, sender delivery and an approved Gemini billing profile separately. Provider acceptance alone cannot establish delivery.

## Layout and fixtures

Vitest runs in Node. The alias in `vitest.config.ts` resolves `@/` to `src/` as in `tsconfig.json`. Tests exercise the real validation and pricing modules. Shared workloads in `tests/fixtures/workloads.ts` use the reviewed 2026-12-15-r2 catalog and explicitly evaluate on 2026-12-15 unless testing another date. Financial fixtures pin their evaluation date. HTTP handlers and SQL accounting can use the current UTC date.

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

The foundation checks cover its six tables, client ACLs, absence of permissive policies, role-based reads and writes, exact spend bounds, alert deduplication, owner expiry, replay keys, duplicate reservations, UTC dispatch and accounting constraints. After all migrations, a read-only inspection in the dashboard should return seven rows with RLS enabled and both access flags false.

```sql
select relname, relrowsecurity,
  has_any_column_privilege('anon', oid, 'SELECT,INSERT,UPDATE') as anon_access,
  has_any_column_privilege('authenticated', oid, 'SELECT,INSERT,UPDATE') as user_access
from pg_class where relnamespace = 'public'::regnamespace
and relname in ('estimates','public_reports','leads','request_keys','budget_days','intake_reservations','intake_control');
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
