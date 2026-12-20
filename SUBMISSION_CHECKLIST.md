# TokenWise submission checklist

Source: Credex Web Development Intern Assignment, Round 1, Meterline LLM Cost Optimizer, eight pages. Task 39 commit a14b3c9 confirmed on GitHub main. Task 40 assets reviewed locally. Earlier hosted checks retain their original scope. Complete means evidence exists for that row. Partial means some requirements remain unmet. Pending means evidence or action is missing. Local demonstrations cannot establish hosted behavior.

## Submission gates · pages 1, 5, 7 and 8

| Status | Required outcome | Evidence or remaining action |
| --- | --- | --- |
| Pending | One Google Form response by release date + 6 days at 11:59 PM IST. Late entries excluded. | Confirm the actual release notice and form URL. The first Git date alone cannot establish the deadline. |
| Partial | Public [GitHub repository](https://github.com/omdasmeena/tokenwise) with all exact root filenames in plain Markdown and CI at the specified path | New files are local. Verify access signed out after the final push. Missing items can cause automatic rejection. |
| Complete | Reachable [live deployment](https://tokenwise-6k71.vercel.app/) without login | Operator confirmed Incognito access. On 2026-12-19 an independent anonymous GET returned HTTP 200 without following redirects. Fresh Chrome loaded TokenWise on the submitted hostname with the manual form and Calculate button visible. |
| Complete | Mobile Lighthouse on deployed URL, Performance ≥85, Accessibility ≥90, Best Practices ≥90 | [Task 37 results](TESTS.md#task-37-production-mobile-lighthouse) on the public calculator scored **97 / 100 / 100**. SEO 92, no required minimum. [Final report](docs/lighthouse/2026-12-20-mobile.html) · [Raw JSON](docs/lighthouse/2026-12-20-mobile.json). |
| Complete | Meaningful Git messages on five or more calendar dates | 37 commits through Task 38 across Dec 15–20, 2026. All six dates fall within the December 15–20 build log. Conventional Commits preferred. |
| Partial | Six daily log entries and honest AI disclosure, no invented interviews, no unsupported price or benchmark claims | ChatGPT and Codex disclosed. Day 6 and real conversations remain outstanding. Record ambiguities in BUILD_LOG.md. No questions to the hiring team during the week. |
| Complete | Permitted frontend, justified choice, original dashboard, TypeScript preferred | Next.js, React, TypeScript, custom Tailwind UI and Recharts. See [architecture](ARCHITECTURE.md). |
| Partial | No private dependencies, closed-source libraries, builder templates, hardcoded secrets or client-side LLM calls | npm lockfile and server adapters present. Prior scoped secret checks passed. Review final staged files and dependency licenses before submission. |

## Six mandatory features · pages 2–4

| Status | Requirement | Implementation and gap |
| --- | --- | --- |
| Partial | Free named app, cold landing, no account, instant estimate before requesting email, report saving and call offer | The estimator is publicly accessible. Public writes and delivery remain disabled. |
| Partial | 1. Current submission-week OpenAI, Anthropic, Gemini, Mistral, DeepSeek and at least one hosted open-weight provider, each with flagship, middle and smallest model | [Catalog](src/domain/catalog/models.ts) has seven hosts including Groq and Together. Together is explicitly permissible. DeepSeek has two entries. DeepSeek aliases duplicate existing revisions. Groq’s third entry is preview. See Task 38. Extra rows elsewhere do not fill missing roles. |
| Complete | Multiple lines with provider, model, requests/month, average input and output tokens, repeated input prefix %, share that can wait 24 hours and reload persistence | [Editor](src/components/workload/Estimator.tsx), [fields](src/components/workload/WorkloadRow.tsx), [tests](tests/unit/workloads.test.ts). Drafts persist when browser storage is available. |
| Complete | Chat, classification/extraction, summarization, code generation, RAG/Q&A, agentic/multi-step. Frontier, good enough and cheapest acceptable quality | [Workload contract](src/contracts/workload.ts) and [task list](src/domain/catalog/types.ts). |
| Partial | 2. Plain-English text box calls an LLM to produce structured lines with schema validation | [Intake](src/components/workload/Intake.tsx), [server](src/server/intake) and [schema](src/contracts/intake.ts) exist. Live Gemini disabled. |
| Complete | Editable review before calculation, inferred fields marked, clear manual fallback on failure, timeout or invalid data, works with AI off | Review and fallback implemented and covered by offline tests. Manual flow captured. No live inference claim. |
| Complete | Full prompts, deterministic math and recommendations | [PROMPTS.md](PROMPTS.md) includes system text, examples, user payload and schema. [Cost engine](src/domain/cost) has no model dependency. |
| Partial | 3. Each line priced monthly from published rates, cheapest qualifying alternatives by task and quality | [Baseline](src/domain/cost/baseline.ts) and [ranking](src/domain/cost/rank.ts). Only Chat has qualified evidence. Other five tasks lack qualified destinations. |
| Partial | Real provider cache prices on repeated input and batch prices on delay-tolerant traffic | [Prices](src/domain/catalog/prices.ts) and [processing](src/domain/cost/price.ts) handle eligible combinations. Unsupported and uncertain combinations stay out. Recheck original sources. |
| Complete | Easy requests routed to a smaller model, remaining traffic on primary, split and rationale disclosed | [Plans](src/domain/cost/plans.ts) test eligible splits with review. Section 10 of ARCHITECTURE.md explains scenario assumptions. Evidence can prevent a route. |
| Complete | Flat hypothetical Meterline 20%, stated lever order and rationale, no double-counting | [Attribution](src/domain/cost/attribute.ts) compares replacement, routing, cache and batch in succession, then discounts residual spend. See [conservation tests](tests/unit/conservation.test.ts). |
| Partial | Every price tied to official dated URL, every quality placement backed by public evidence and judgment notes | [Prices](PRICING_SOURCES.md) and [tiers](MODEL_TIERS.md). Tariffs checked December 19 UTC. Only Chat has qualifying evidence. |
| Complete | 4. Current and optimized monthly spend, annual savings, per-line model, cost, recommended change, savings and short reason, contribution chart | [Dashboard](src/components/results/Dashboard.tsx), [charts](src/components/results/Plot.tsx) and [local example](docs/demo/dashboard.png). |
| Partial | Three model options per line comparing price, tier and trade-off | [Recommendations](src/components/results/Recommendations.tsx) show up to three eligible options. Demo has three. Fewer appear if evidence is insufficient. |
| Partial | Over $1,000 monthly savings promotes a Meterline call. Under $50 or already efficient honestly offers price-drop signup | [Offer logic](src/lib/dashboard.ts) and [form](src/components/conversion/LeadForm.tsx). The local form now offers a call explicitly when enabled. Hosted registration remains closed. Automated alert delivery is bonus only. |
| Partial | 5. Email after results, company, role and monthly spend band optional, real backend | Consent-specific forms, [lead handler](src/server/leads/handler.ts) and [Supabase migrations](supabase/migrations) exist. Operator confirmed restricted RPCs. Public writes disabled. |
| Pending | Transactional email with a working report URL | [Resend adapter](src/server/email) exists. Credential revoked, verified sender and actual delivery outstanding. |
| Partial | IP limits and maximum input lengths on lead and AI paths, hard $5/day key limit and documented exhaustion | [Admission](src/server/admission.ts) limits leads to 5/hour and intake to 5/minute and 20/day. Both have 32 KiB bodies. Descriptions ≤2,000 characters. [Ledger](src/server/intake/budget.ts) reserves a worst case and returns 429 budget_exhausted with manual fallback. No approved billing profile. Hosted proxy trust unverified. |
| Partial | 6. Unique public URL, remove email and company, retain models, volumes and savings | [Projection](src/server/reports/projection.ts) and [routes](src/app/r). No live publication evidence. |
| Partial | Dynamic savings Open Graph image and Twitter/X tags | [Social implementation](src/app/r) and [tests](tests/unit/social.test.ts). Valid public report and image still need end-to-end proof. |

## Required files · pages 5–7

| Status | Exact artifact | Required content and evidence |
| --- | --- | --- |
| Complete locally | [README.md](README.md) | Two-sentence overview and audience, four screenshots, MP4 link, install, run, deploy, environment settings, five Decisions with trade-offs and deployment link. Six feature statuses, stack, limitations, production Lighthouse and 356/356 tests included. All five asset paths resolve locally. Check anonymous access after the Task 40 push. |
| Complete | [ARCHITECTURE.md](ARCHITECTURE.md) | Mermaid diagram, description-to-report flow, stack rationale, latency and cost controls, 10,000 reports/day plan. |
| Partial | [BUILD_LOG.md](BUILD_LOG.md) | Six exact Day N -- YYYY-MM-DD headings, Hours worked, Shipped today, Learned, Stuck on and Tomorrow. Days 1–5 have 21 confirmed hours so far, with no days off. Update Day 5 only if more time is worked. Complete Day 6 after the work is done. |
| Complete locally | [RETRO.md](RETRO.md) | Five answers of 208, 200, 201, 215 and 167 words. Covers double counting, independent revocation, synthetic intake replay, ChatGPT and Codex, and five reasoned scores. The boundary regression caught the missing input limits during assisted development. No manual discovery or live Gemini failure is claimed. |
| Complete locally | [TESTS.md](TESTS.md) | File, purpose and commands, 356 passing cases in 29 unit files at Task 38. Exceeds eight total, five cost including overlap and two LLM validation minimums. The new catalog input-cap regression is included. |
| Partial | [.github/workflows/ci.yml](.github/workflows/ci.yml) | Push to main runs lint, types and tests. [14c2635 passed](https://github.com/omdasmeena/tokenwise/actions/runs/50525376001). Final submission SHA must be green. |
| Complete | [PRICING_SOURCES.md](PRICING_SOURCES.md) | Provider headings and model input/output, cache write/read per million, URLs and check dates. Reviewed for 22 listings. Unknown terms remain blocked. |
| Partial | [MODEL_TIERS.md](MODEL_TIERS.md) | Per-task evidence and judgment notes. Missing grades must remain explicit. |
| Complete | [PROMPTS.md](PROMPTS.md) | Full prompt, schema, rationale, limitation and offline failure case. |
| Complete | [GTM.md](GTM.md) | 300–700 words. Exact role and stage, trigger, search, named communities, first 100 users in 30 days with no paid budget, exclusive Meterline channel, week-one goals. |
| Complete | [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) | 300–700 words. Contract, margin, CAC per channel, report-to-booking-to-payment break-even and $1M ARR in 18 months. Assumptions only. |
| Pending | [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) | Three actual 10–15 minute conversations with API payers. Each 150–300 words with name or initials, role, stage, approximate monthly spend, at least three verbatim quotes, surprise and product change. No notes supplied. |
| Complete | [LANDING_COPY.md](LANDING_COPY.md) | Headline ≤10 words, subheadline ≤25, primary CTA, explicitly mocked proof, five FAQs including storage and accuracy. |
| Complete | [METRICS.md](METRICS.md) | 200–500 words. North Star and rationale, three inputs, initial instrumentation and numeric pivot threshold. |

## Task 35 deployment review

Public access passed. All five Task 35 application changes were committed in 80d0715. Local HEAD matched GitHub main. GitHub Actions and both Vercel deployment statuses succeeded. The admission, reports and leads suites passed 77 tests locally. No activation flags changed. Gemini lacks an approved billing profile. Public signup and publication remain closed pending trusted ingress and hosted publication, cache and revocation checks. Resend delivery remains disabled pending sender verification and credentials.

## Task 36 verification · 2026-12-19

Scope follows pages 2–4 of the brief. The signed-out production browser check used synthetic manual inputs and blocked non-GET requests. No write or inference was attempted. The four UI edits were subsequently pushed in 14c2635 and Vercel reported deployment success. The earlier SQL, provider and browser fixtures in [TESTS.md](TESTS.md) are supporting evidence only.

| MVP | Verdict | Observed behavior and shortest remaining step |
| --- | --- | --- |
| 1. Workloads | PARTIAL PASS | Live Chrome blocked incomplete and zero-volume input, restored OpenAI and Anthropic rows on reload and calculated both. Local help now states the 24-hour wait. Verify submission-week role coverage, especially DeepSeek's missing third slot, against official sources. |
| 2. AI intake | PARTIAL PASS | Live AI mode returned to manual with the second provider intact. Prompt, inferred-field review, editable import and error handling have local fixture coverage. Approve a bounded model profile and validate one authorized real extraction with the existing limits. |
| 3. Cost engine | PARTIAL PASS | Reviewed chat yielded $3,200 baseline, $1,200 optimized and $960 after the hypothetical 20% discount. The $2,000 provider change plus $240 commitment gives $26,880 annually. Local tests cover cache, batch, routing and conservation. Five tasks lack qualified alternatives. Add verified task evidence and price coverage before expanding recommendations. |
| 4. Results | PARTIAL PASS | Live Chrome showed three qualified alternatives, three rendered charts, Meterline and price-alert branches. Local cards now expose quality grades, explain each selection and waterfall ordering, and offer a call when enabled. Fewer than three defensible choices remain possible. Public CTA submissions are closed. |
| 5. Leads and delivery | PARTIAL PASS | Live signup was closed. Consent and persistence have handler and SQL coverage. Operator confirmed Supabase grants. Verify ingress and isolated writes, then prove delivery using a verified sender and restricted credential. No hosted lead or mail success claimed. |
| 6. Public reports | PARTIAL PASS | Live sharing was closed. Earlier missing-link checks and local report, social metadata and revocation fixtures do not establish successful publication. Use an authorized isolated synthetic report to check redaction, HTML, PNG, X tags, no-store and fresh 404s after revocation. |

**Task 36 checks.** 97 targeted tests passed across ten files. TypeScript, ESLint on the four components and Git whitespace checks passed. Local static rendering checked the batch wording, three grades, reasons, waterfall text and both enabled and closed form states. No hosted flags changed. Task 37 results are linked above.

## Final preparation order

1. Schedule all three interviews. Do not expose diagnostics or turn on paid or unverified paths. Record only genuine notes.
2. During the first hour complete interviews and leave Day 6 pending until work concludes. Keep the production Lighthouse evidence with the submission.
3. Review provider coverage and the call offer after the next release. Keep the existing real adapters. Live AI needs an approved exact model, proven bounded charge and dedicated key. Hosted writes need trusted ingress, isolated persistence and revocation evidence. Delivery additionally needs verified sender credentials. Keep blocked paths disclosed if prerequisites are unavailable.
4. In the final hour review the staged file list, include docs/demo and docs/lighthouse, exclude credentials and temporary diagnostics, obtain approval for publishing, confirm CI on the actual final SHA, open both links signed out and submit the form once. Save the receipt.

**Optional only after the MVP:** live model spot-check, CSV import, automated price-change emails, embeddable widget and launch post. Additional infrastructure work earns no substitute for required deliverables.

## Task 38 pricing and benchmarks · PARTIAL PASS

- Local catalog 2026-12-19-r3 covers OpenAI (4), Anthropic (4), Gemini (3), Mistral (3), DeepSeek (2), Groq (2 production plus 1 preview) and Together (3). Together covers the hosted open-weight range. Economy roles describe selected families. No third distinct direct DeepSeek model was listed. Mistral and Together lack verified separate output limits for these entries.
- [Evidence matrix](MODEL_TIERS.md) covers 132 cells. Five Chat settings qualify, 40 cells are conditional and 87 are ineligible. Classification/extraction, summarization, code generation, RAG/Q&A and agentic work still need comparable task evaluations at the selected effort and quality floor.
- 356 tests across 29 files and TypeScript passed locally. The [reference case](PRICING_SOURCES.md#submission-reference) gives $3,200 → $1,200 → $960 with hypothetical commitment. No paid calls or deployment.

## Task 40 demo and screenshots · PASS locally

The README requirement on page 5 is at least three screenshots and a demo video link. The PDF specifies no narration, video length, external host or mandatory sequence. The separate live URL remains required.

- [Start](docs/demo/start.png) and [dashboard](docs/demo/dashboard.png) retained. [Workload](docs/demo/workload.png) and [recommendations](docs/demo/options.png) refreshed for the 24-hour batch condition and current quality tiers. All four PNGs are 1360 × 850.
- [Silent walkthrough](docs/demo/tokenwise.mp4) runs 38.07 seconds at 1360 × 850, H.264, 15 fps. FFmpeg decoded all 571 frames. Chrome reached the end at 4× without a playback error.
- Synthetic manual input, reviewed assumptions, $3,200 baseline, $1,200 qualified plan, hypothetical $960 final bill, charts and alternatives. No credentials or personal records are visible. The walkthrough makes no claim of live AI extraction, lead storage, email delivery or report publication.
- After push, open the README signed out, verify the four images and download or play the linked MP4.

## Task 41 · PARTIAL PASS · 2026-12-20

- [Local validation](TESTS.md#task-41-verification--2026-12-20) passed lint, type checking, 356 tests across 29 files, production build and Git whitespace checks. All 13 required root documents and the CI workflow exist locally.
- Public repository and calculator returned HTTP 200. Production revision unconfirmed. [Green CI](https://github.com/omdasmeena/tokenwise/actions/runs/50527977519) covers Task 39 only. Task 40 remains local. All five demo downloads returned HTTP 404 on main.
- Verify media and CI on the published candidate. Three interviews and Day 6 remain pending. Provider coverage, quality evidence, live integration gaps and form submission remain open as listed above. Activation flags unchanged.
