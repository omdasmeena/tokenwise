# TokenWise retrospective

## 1. The hardest bug to prevent was counting the same savings twice

The hardest part of TokenWise was making the savings breakdown add up when several optimizations affect the same tokens. I suspected that comparing every strategy with the original bill would overstate savings. A cheaper model changes what a cache hit is worth, and a request with a repeated prefix might also qualify for batch processing.

The simplest way to expose the problem is to follow one workload through the [commitment fixtures](tests/unit/commitment.test.ts). Switching models takes the monthly estimate from $3,200 to $1,200. Applying 20% to the original bill would claim another $640. Only $1,200 remains to discount, so the hypothetical commitment saves $240. That one choice would inflate the estimate by $400.

The [cost engine](src/domain/cost/attribute.ts) compares complete plans as it allows model switching, routing, caching and batching in sequence. Each step gets the difference from the preceding bill. The provider rules determine which rates can coexist. For example, the [Groq fixture](tests/unit/synthetic-pricing.test.ts) checks that batch pricing overrides caching. The commitment applies once to the final qualified plan.

The [attribution tests](tests/unit/attribution.test.ts) check that the changes add up to the difference between the starting and ending bills in both pricing periods. That check matters more to me than the amount credited to any individual strategy, which depends on the order of comparison.

## 2. A decision that changed

I initially used the private estimate's owner token for revocation in the sharing flow. That was a reasonable starting point for a calculator without accounts. Someone opening a shared link could read the report, while the person who created it could remove it from the same session. The [original handler](https://github.com/omdasmeena/tokenwise/commit/9fef7c8) accepted an estimate ID and an owner token for that operation.

The retention periods exposed a problem. A private estimate lasts 24 hours, while its public report can live for 90 days. A developer might share a link during a budget review and want to withdraw it the following week. Keeping the tab open would be a poor recovery mechanism, and retaining the entire private workload for three months would defeat the shorter retention policy.

I changed that design in [0d67073](https://github.com/omdasmeena/tokenwise/commit/0d67073) by adding a separate management code. The reader gets a public URL. The publisher gets a credential that can revoke that publication after the private estimate expires. This introduces a real burden on the publisher. They must keep the code somewhere private, and losing it can mean losing control of the link. The UI therefore explains the consequence before sharing and keeps the code out of the public URL.

## 3. How the intake prompt evolved

An offline regression case captures the problem with the first extraction design. The input was “About 1.5 million requests/month. 900 total tokens. 60% of requests repeat. 30% async.” A deliberately flawed structured response assigned 900 to input tokens, 60 to the repeated prefix and 30 to batch eligibility. It also expanded the monthly count to 1,500,000.

Replaying that response against the normalizer from 2155ece reproduced the failure. The original check found the three smaller numbers in the text and accepted them. It dropped the monthly volume because the expanded integer did not appear literally. The first instruction described percentages but left the relevant units ambiguous.

Version f2011e0 paired examples with more precise instructions. Total tokens cannot establish an input/output split. Repetition across requests does not establish the share of input tokens in a common prefix. Asynchronous work may have a deadline much shorter than a day. The current replay preserved 1,500,000 and cleared all three unsupported fields. The reviewer can correct the gaps before calculating.

This experiment used the same synthetic JSON for both implementations. It demonstrates a change in validation behavior. It cannot establish how often a live Gemini model would make these mistakes. See [the prompt](PROMPTS.md) and [regression cases](tests/unit/prompt.test.ts).

## 4. How AI coding tools were used

I used ChatGPT and Codex during development. I used the conversation to describe the requirements and set limits on what the tools could change. Codex inspected files and Git history, edited code, prepared tests and helped document the results. I kept pricing arithmetic in deterministic code and required source evidence for model eligibility. A confident explanation alone could still hide a mistake.

The intake replay showed why numeric validation needs context. The earlier validator accepted numbers that appeared in the description even when they described the wrong quantity. It also rejected a correct expansion of “1.5 million.” Replaying synthetic output against both versions isolated the validator’s behavior without spending money on inference.

During the pricing review, Codex added an optional input limit and eligibility checks but omitted the limit from the Astra and Sol catalog entries. The [boundary regression](tests/unit/catalog.test.ts) expected an input above 922,000 tokens to be rejected. The eligibility check accepted it while the total context still fit. TypeScript also flagged the limit’s unknown type. Adding the numeric limit to both entries resolved the errors.

The automated checks caught that omission during the assisted session. I cannot claim I spotted it by hand. My takeaway was to require a failing example that exercises the actual catalog entries whenever a tool adds a validation rule.

## 5. Self-assessment

- **Discipline — 6/10.** I logged 21 hours across the first five days and made 34 commits during that period, but reconstructing later entries from Git loses details about unsuccessful attempts that a daily log could have captured.
- **Code quality — 8/10.** Typed boundaries, unit tests and a pure cost engine make the arithmetic inspectable, although the number of settings and separate release checks makes the full path harder to reproduce.
- **Design sense — 7/10.** The dashboard distinguishes provider savings from the commitment assumption and supports small screens, but the manual form still asks users for information they may struggle to estimate.
- **Problem-solving — 8/10.** The savings breakdown reconciles to the final bill, and the separate revocation code resolves the mismatch between private and public retention periods, while the lack of a proven live extraction path leaves an important usability problem unresolved.
- **Product thinking — 5/10.** The anonymous estimator offers value before asking for contact information, but customer evidence is still missing and the closed conversion paths prevent a real test of demand.
