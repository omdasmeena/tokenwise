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

## Contract and acquisition assumptions

Assume a 12-month gateway subscription at $200 per month excluding pass-through tokens. Annual contract value is $2,400. At $50 variable servicing cost per month, gross contribution is $150 monthly or $1,800 yearly, a 75% margin. These are assumptions.

Use the [30-day plan](GTM.md) with zero advertising spend. Value founder time at $25 per hour. Assume 5% of report users book a call and 20% of bookings convert, including no-shows. Each completion yields 0.01 expected customers.

| Channel | Reports | Hours | Expected customers | Time CAC |
| --- | ---: | ---: | ---: | ---: |
| GitHub and developer communities | 15 | 6 | 0.15 | $1,000 |
| Organic search | 25 | 5 | 0.25 | $500 |
| LinkedIn | 20 | 4 | 0.20 | $500 |
| Meterline gateway invoice | 40 | 2 | 0.40 | $125 |

Each channel has $0 direct paid CAC. Time CAC divides hours times $25 by expected customers. With 100 reports, five calls and one expected customer, blended acquisition cost including infrastructure is 17 × $25 + $70 = $495. Payback takes $495 / $150 = 3.3 months. Annual gross contribution after this allocation is $1,305 before other overhead. Allocate each month’s fixed costs once to that month’s acquisition cohort.

## Break-even and scale

At 100 reports the annual contribution test is 100 × booking rate × close rate × $1,800 > $495. Combined conversion must exceed 0.275%. With 5% booking, closing must exceed 5.5%. With 20% closing, booking must exceed 1.375%. First-month payback requires over 3.3% combined conversion. At 1%, the first month loses $345 including time and earns $80 excluding time. A full $155 inference month would erase the cash surplus.

Reaching $1M ARR by month 18 requires 417 active accounts at $2,400 each, or $1,000,800 ARR. Without churn that needs 41,700 completed reports and 2,085 bookings. After 100 reports in month one, the remaining 17 months average about 2,447 reports each. Meterline would need wider invoice distribution, sustained closing rates and contract renewals. The initial plan alone falls short.
