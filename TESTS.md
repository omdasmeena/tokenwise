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

## Remaining coverage

The suite validates the pinned catalog and financial assumptions. It cannot verify live pricing, real cache hits, model quality on customer traffic or commercial commitment eligibility. Browser interaction, persistence, accessibility, database concurrency and external integrations need separate tests.

Task 17 should extend schema coverage to missing units, ambiguous quantities, conflicting evidence and additional adversarial descriptions. Verify that invalid output cannot reach calculation without review. Add database reservation and replay tests with the backend. Real extraction accuracy, the review interface and persistent safeguards remain untested.
