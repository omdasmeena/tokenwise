## Day 1 — 2026-12-15

**Hours worked:** Approximately 4 hours

**Shipped today:**

- Reviewed the assignment requirements and created the public TokenWise GitHub repository.
- Initialized Next.js with TypeScript, Tailwind CSS and ESLint. Fixed the Turbopack workspace-root warning and verified linting, TypeScript checks and the production build.
- Designed the application architecture and documented it in `ARCHITECTURE.md`.
- Researched seven LLM providers and 22 models. Created and revised `PRICING_SOURCES.md` and `MODEL_TIERS.md` to document pricing uncertainties, model coverage gaps and the policy for conditional recommendations.
- Committed and pushed the research documentation.
- Started customer discovery outreach.

**Learned:**

- Pricing can depend on prompt length, processing mode and time of day. Cache and batch discounts can only be combined when the provider explicitly allows it.
- Provider guidance can identify models worth testing. Conditional savings estimates need to stay separate from savings that meet the user's quality requirement.

**Stuck on:**

- DeepSeek listed only two distinct direct API models. Groq listed only two production models for general text workloads. Together AI remains a separate hosting alternative.
- Some cache rules, batch eligibility, output limits and regional prices remain unverified.
- Only Chat had qualified candidates under the documented evaluation settings. The other five task categories still need comparable evidence or workload-specific validation.

**Tomorrow:**

- Build a versioned pricing registry that distinguishes published, derived and unknown rates.
- Create the multi-workload input interface, validate inputs and persist drafts locally across reloads.
- Implement the deterministic cost engine and evaluate model changes, routing, prompt caching and batch processing without double-counting savings. Show the assumed Meterline commitment discount separately.
- Write unit tests for input validation, pricing thresholds, optimization eligibility and savings calculations.
