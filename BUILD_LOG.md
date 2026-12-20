## Day 1 — 2026-12-15

**Hours worked:** 4

**Shipped today:**

- Reviewed the assignment requirements and created the public TokenWise GitHub repository.
- Initialized Next.js with TypeScript, Tailwind CSS and ESLint. Fixed the Turbopack workspace-root warning and verified linting, TypeScript checks and the production build.
- Designed the application architecture and documented it in `ARCHITECTURE.md`.
- Researched seven LLM providers and 22 models. Created and revised `PRICING_SOURCES.md` and `MODEL_TIERS.md` to document pricing uncertainties, model coverage gaps and the policy for conditional recommendations.
- Committed and pushed the research documentation.
- Started customer discovery outreach.
- After the original Day 1 entry (74197af), added the versioned catalog and eligibility rules (ec9942e) and a responsive multi-workload editor (85a5daf).

**Learned:**

- Pricing can depend on prompt length, processing mode and time of day. Cache and batch discounts can only be combined when the provider explicitly allows it.
- Provider guidance can identify models worth testing. Conditional savings estimates need to stay separate from savings that meet the user's quality requirement.

**Stuck on:**

- DeepSeek listed only two distinct direct API models. Groq listed only two production models for general text workloads. Together AI remains a separate hosting alternative.
- Some cache rules, batch eligibility, output limits and regional prices remain unverified.
- Only Chat had qualified candidates under the documented evaluation settings. The other five task categories still need comparable evidence or workload-specific validation.

**Tomorrow:**

- Add validation and reload persistence to the new workload editor.
- Implement the deterministic cost engine and evaluate model changes, routing, prompt caching and batch processing without double-counting savings. Show the assumed Meterline commitment discount separately.
- Write unit tests for input validation, pricing thresholds, optimization eligibility and savings calculations.

## Day 2 — 2026-12-16

**Hours worked:** 5

**Shipped today:** Added draft persistence and input validation (f183c32). Built the baseline calculator, optimization plans, separate 20% commitment scenario and regression suite (e76a675 through 01c5efa). Added structured extraction, editable review and manual fallback (2155ece through 191663c). Connected the dashboard and ranked recommendations (0b93203, 869f2a7) and added the Supabase schema (e052bbc).

**Learned:** The original number check could accept 900 total tokens as 900 input tokens. The revised validator checks the units and leaves the split for review (f2011e0).

**Stuck on:** A general task label cannot establish that a benchmark matches the user's workload. The engine separates conditional trials.

**Tomorrow:** Connect consented lead storage and report delivery.

## Day 3 — 2026-12-17

**Hours worked:** 3

**Shipped today:** Added consent checks and transactional lead storage (dc90e2d). Implemented the report email adapter and delivery status tracking (3183790). Live delivery was unverified.

**Learned:** Repeating a form after a timeout needs a stable request identifier. Sending email inside the save transaction would complicate recovery.

**Stuck on:** A timeout could leave the send outcome unknown. Retrying automatically could send a duplicate. Provider acceptance alone cannot confirm inbox delivery.

**Tomorrow:** Build report URLs, social previews, revocation and shared admission controls.

## Day 4 — 2026-12-18

**Hours worked:** 4

**Shipped today:** Implemented sanitized reports (9fef7c8), dynamic images (293f35e), Redis limits and the AI reservation ledger (21300c0), then durable revocation (0d67073).

**Learned:** A 24-hour private owner credential leaves a gap for a 90-day public link. A separate private management code keeps revocation possible.

**Stuck on:** The output limit covers only part of the charge. The complete request and hidden reasoning also need defensible upper bounds. The billing allowlist stayed empty.

**Tomorrow:** Document acquisition economics and improve release checks, accessibility and mobile loading.

## Day 5 — 2026-12-19

**Hours worked:** 5

**Shipped today:** Added GTM and economic assumptions (c04c845), landing changes and metrics (a2fb0a4), financial validation (f65e1d7), CI (765975e), dependency fixes (cf9972b), mobile improvements (85a5ca6) deployment safeguards (a1b98fe) and a fix to prevent email requests when delivery is disabled (80d0715).

For the hosted open-weight requirement, I counted Groq and Together as eligible hosts and kept DeepSeek's missing tier separate. Captured the local manual example and replayed a synthetic ambiguous extraction through the original and revised validators.

**Learned:** At 390, 412 and 414 pixels, the draft status pushed Reset onto another line after hydration and moved the card by 26 pixels. Giving the status a stable flex basis eliminated the shift in the final [local runs](TESTS.md#local-lighthouse-navigation).

**Stuck on:** An early anonymous request redirected to Vercel sign-in, so that run measured the login page. Live intake, report creation and delivery still require evidence. Customer notes and personal retrospective details are missing from the repository.

**Tomorrow:** Confirm public access, finish the interview notes and retrospective using actual evidence, and check the final submission links and CI result.

## Day 6 — 2026-12-20

**Hours worked:** 6

**Shipped today:**

- Clarified workload eligibility, model tiers, savings attribution and the Meterline call offer (14c2635). Recorded [production mobile Lighthouse results](TESTS.md#task-37-production-mobile-lighthouse) of 97 Performance, 100 Accessibility, 100 Best Practices and 92 SEO (610cf51).
- Committed the final seven-provider pricing review, refreshed benchmark evidence and enforced model input limits (3f09803). The [pricing sources](PRICING_SOURCES.md) retain their December 19 UTC verification date.
- Updated the README, financial retrospective and checklist (a14b3c9). Published four screenshots, a silent [38-second demo](docs/demo/tokenwise.mp4) and submission documentation. All five anonymous downloads matched the local files.
- Verified that GitHub main matched submission candidate [3751bded879d9c9caef9a38cba9f397349b38d8c](https://github.com/omdasmeena/tokenwise/commit/3751bded879d9c9caef9a38cba9f397349b38d8c). [CI run 50605600457](https://github.com/omdasmeena/tokenwise/actions/runs/50605600457) passed. Local validation passed lint, type checking, 356 tests in 29 files and the production build. Vercel reported success and the public calculator returned HTTP 200.

**Learned:** The input-limit regression showed why a cheaper model must also fit the request. The demo separates the $3,200 monthly baseline, the $1,200 qualified plan and the hypothetical 20% commitment that brings the estimate to $960.

**Stuck on:** Three customer interviews remain outstanding. Only Chat has qualifying benchmark evidence. DeepSeek still has two distinct direct models and Groq's third option is in preview. Live AI intake, lead writes, report publication and email delivery remain disabled. The manual demo uses synthetic data.

**Tomorrow:** Review the final submission links, deadline and form details. Keep unresolved gaps visible and include only genuine interview evidence.

---

**Six-day total:** 27 confirmed hours across six consecutive days, with no days off.

**Git history through 3751bde:** 39 commits across six IST calendar dates, exceeding the five-date minimum. December 15 through 20 had 7, 13, 2, 4, 8 and 5 commits respectively. Later documentation commits are outside this count.

**Record basis:** Hours were supplied by the author. The original Day 1 entry, Git history and validation records support this retrospective. The plans for Days 2–4 reflect the work that followed. ChatGPT and Codex assistance is described in [RETRO.md](RETRO.md).
