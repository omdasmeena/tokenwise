# TokenWise development history

TokenWise helps developers and founders compare monthly LLM costs across workloads. The [public calculator](https://tokenwise-6k71.vercel.app/) accepts manual inputs, saves drafts in the browser and explains how each recommended change affects the bill. The [demo](docs/demo/tokenwise.mp4) uses synthetic data.

## Six days of development

The [daily build log](BUILD_LOG.md) records 27 confirmed hours. The table counts 39 commits through [3751bde](https://github.com/omdasmeena/tokenwise/commit/3751bded879d9c9caef9a38cba9f397349b38d8c) by IST date. It excludes subsequent documentation commits.

| December 2026 | Hours | Commits | Milestone | Last commit that day within this range |
| --- | ---: | ---: | --- | --- |
| 15 | 4 | 7 | Set up Next.js and TypeScript, documented pricing sources and built the versioned catalog and workload editor. | `85a5daf` |
| 16 | 5 | 13 | Added draft validation, pricing and optimization, structured intake review, dashboard, recommendations and database schema. | `e052bbc` |
| 17 | 3 | 2 | Implemented consent checks, transactional lead storage and email delivery tracking. | `3183790` |
| 18 | 4 | 4 | Added sanitized reports, social previews, request limits, AI budget reservations and revocation. | `0d67073` |
| 19 | 5 | 8 | Documented acquisition economics, introduced CI, improved mobile layout and prevented email requests when delivery is disabled. | `80d0715` |
| 20 | 6 | 5 | Reviewed pricing and benchmark evidence, enforced input limits, recorded production Lighthouse results and published the walkthrough. | `3751bde` |

## Architecture and failure handling

The [architecture](ARCHITECTURE.md) separates input interpretation from pricing. The server-side AI adapter proposes structured workloads. Schema and provenance checks flag uncertain values for review. For example, a description giving 900 total tokens does not establish that all 900 are input tokens. The revised validator leaves that split for the user. Manual entry remains available when inference is disabled.

Report delivery has two distinct outcomes. A database save can succeed while an email request times out. The implementation tracks delivery separately and uses stable request identifiers to avoid duplicating a save. An uncertain send outcome cannot establish inbox delivery. For shared reports, a separate management code allows revocation after the short-lived owner credential expires.

## How the savings calculation balances

The [cost engine](src/domain/cost/attribute.ts) starts with the current bill. At each stage it selects the best eligible plan available with the strategies allowed so far, retaining earlier options. The order is model replacement, routing, prompt caching and batch processing. Each stage records the difference from the previous plan. This prevents a second strategy from claiming savings already attributed to the first.

The [reference example](PRICING_SOURCES.md#submission-reference) illustrates the [conservation check](tests/unit/conservation.test.ts).

| Monthly amount | Calculation |
| --- | ---: |
| Current workload | $3,200 |
| Qualified provider plan | $1,200 |
| Provider savings | $3,200 − $1,200 = $2,000 |
| Hypothetical Meterline discount | 20% × $1,200 = $240 |
| Final scenario | $1,200 − $240 = $960 |

The two savings amounts sum to $2,240, exactly the difference between $3,200 and $960. The discount applies once to the qualified residual cost. These are modeled amounts, with no claim of realized customer savings.

## AI assistance and verification

ChatGPT helped clarify requirements. Codex inspected history, edited code, prepared tests and documented results. The [retrospective](RETRO.md) describes an omission in the assisted catalog change. Astra and Sol lacked input limits, so a request above 922,000 input tokens could pass the total-context check. The [boundary test](tests/unit/catalog.test.ts) exposed the gap. The pricing revision `3f09803` included the corrected limits.

Commit `765975e` introduced [GitHub Actions](.github/workflows/ci.yml). The workflow installs locked dependencies, runs ESLint, generates Next.js types, checks TypeScript, runs Vitest and builds for production with live integrations disabled. The [test record](TESTS.md) reports 356 passing tests in 29 files. [Run 50605600457](https://github.com/omdasmeena/tokenwise/actions/runs/50605600457) passed for `3751bde`. Later runs are listed in [Actions](https://github.com/omdasmeena/tokenwise/actions).

## Deployment and remaining gaps

An early anonymous visit reached Vercel sign-in, so that measurement could not represent the calculator. On mobile, a wrapping draft indicator moved the card by 26 pixels after hydration. Reserving space for the indicator eliminated the observed shift in local checks. The [production mobile report](docs/lighthouse/2026-12-20-mobile.html) recorded 97 Performance, 100 Accessibility, 100 Best Practices and 92 SEO. Vercel reported success for `3751bde`. The public calculator returned HTTP 200 and all four screenshots and the MP4 matched their local copies.

- The [customer worksheet](CUSTOMER_CONVERSATIONS.md) contains no completed interviews. All three remain outstanding.
- Live Gemini intake, lead writes, public report creation and transactional email remain disabled. The manual walkthrough does not exercise these paths.
- The [quality matrix](MODEL_TIERS.md) qualifies candidates only for Chat. Five task categories still need comparable evaluations. DeepSeek has two distinct direct models, Groq's third option is in preview, and separate output limits remain unverified for the reviewed Mistral and Together entries.
