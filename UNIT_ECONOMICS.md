# TokenWise unit economics

TokenWise is free. Customer savings generate no revenue. These hypothetical scenarios model one acquisition cohort's first full month with fictional Meterline. All funnel and commercial figures are assumptions.

## Monthly infrastructure in USD

Official list prices checked 2026-12-18. The owner reports verified Upstash Free connectivity. Other account plans and invoices remain unverified. Commercial budgets assume paid services.

| Service | Published pricing | Modeled monthly cost |
| --- | --- | ---: |
| [Vercel Pro](https://vercel.com/pricing) | $20 starting price, one seat | $20 |
| [Supabase Pro](https://supabase.com/pricing) | From $25, assume one project within credits | $25 |
| [Upstash Redis](https://upstash.com/pricing/redis) | $0.20 per 100,000 commands, assume 100,000 | $0.20 |
| [Resend Pro](https://resend.com/pricing) | $20 for 50,000 transactional emails | $20 |
| Optional domain and monitoring | Assume $1 and $3.80 respectively | $4.80 |
| Gemini | Manual entry throughout | $0 |
| **Total** | **Fixed planning allowance across scenarios** | **$70** |

This future budget includes email capacity even though delivery is disabled pending a verified sender and trusted HTTPS origin. Recheck usage, seat counts, storage, egress and abuse-related costs before launch.

## Optional inference

[Gemini 2.5 Flash-Lite standard text pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-2.5-flash-lite) illustrates $0.10 per million input tokens and $0.40 per million output tokens including thinking. Assume 3,000 input tokens including instructions and schema, and 750 total billable output tokens per extraction.

Cost = (3,000 × $0.10 + 750 × $0.40) / 1,000,000 = **$0.0006** per request, or $6 per 10,000 requests. Volumes are illustrative. The approved profile list is empty. Inference remains disabled. A production reservation requires proven ceilings and rounds the combined charge up to whole micro-USD.

The [admission ledger](src/server/intake/budget.ts) limits authorizations to $5 per UTC day, or $150 over 30 days and at most $155 over 31 days. Provider invoices have no independent guarantee from this control. Manual estimation incurs zero inference cost.

## Assumed monthly acquisition scenarios

Assume $100 monthly outreach spend, $200 monthly revenue per converted account and $50 variable servicing cost per account. The separate hypothetical 20% discount illustrates potential savings for teams willing to commit to predictable usage.

| Assumption or result | Conservative | Base | Optimistic |
| --- | ---: | ---: | ---: |
| Visitors | 1,000 | 2,500 | 5,000 |
| Completion rate | 20% | 40% | 50% |
| Completed estimates | 200 | 1,000 | 2,500 |
| Qualified leads per completion | 1% | 2% | 3% |
| Qualified Meterline inquiries | 2 | 20 | 75 |
| Lead-to-customer rate | 5% | 10% | 12% |
| Expected customers | 0.1 | 2 | 9 |
| Revenue per customer | $200 | $200 | $200 |
| New monthly recurring revenue | $20 | $400 | $1,800 |
| Infrastructure | $70 | $70 | $70 |
| Contribution after acquisition | -$155 | $130 | $1,180 |

Multiply each funnel count by the next rate. Fractional customers represent expectations. Count at most one completion per visitor and deduplicate consented inquiries. Exclude alerts and shares.

## Decision rules

Let S = infrastructure + outreach = $170. Base-case calculations follow.

- Cost per completed estimate = S / completions = $0.17.
- Cost per qualified lead = S / leads = $8.50.
- Cash customer acquisition cost = S / new customers = $85.
- New monthly recurring revenue = new customers × $200 = $400.
- Contribution = revenue − ($50 × customers) − S = $130.
- Contribution margin after acquisition = contribution / revenue = 32.5%.
- Break-even customers = ceiling(S / ($200 − $50)) = 2.

At 10% conversion, expected first-month value per lead before acquisition is $15. Halving conversion leaves one customer and a $20 deficit. Adding $155 of inference expense alone turns base contribution into a $25 deficit. Exclusions include founder labor, engineering, taxes, payment fees, churn and sales delays. Three interviews remain pending. Validate willingness to commit, servicing costs and conversion before allocating spend.
