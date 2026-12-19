# TokenWise measurement plan

No product analytics provider is configured. Events and targets below are proposals with no measured baseline. Start only after privacy review and opt-in. Use UTC periods and report empty denominators as unavailable.

## Primary decisions

- **North star — weekly sessions completing a valid estimate.** Count distinct sessions showing a fully priced dashboard from estimate_completed, once each Monday–Sunday. Aim for 100 per week. This measures access to a usable cost comparison even without signup. Separate partial results.
- **Weekly completion rate.** Divide completing sessions by landing sessions using landing_viewed and estimate_completed. Aim for 40%. Compare sources before changing form copy. Sessions approximate visitor opportunities and can include repeat visitors.
- **Monthly qualified conversion.** Divide completing sessions with a new consented Meterline inquiry by all completing sessions. Target 2% after activation. Exclude alerts, retries and email requests. Low conversion may reflect eligibility. Track offers shown separately.
- **Monthly cost per qualified lead.** Divide infrastructure plus outreach invoices by new eligible Meterline lead records. Aim below $15, the assumed first-month lead value in [unit economics](UNIT_ECONOMICS.md). Reassess spend above that level.

## Proposed events

Count each once per opted-in tab session unless specified. Expire after 30 minutes idle. Deduplicate locally and transmit aggregate counters only. Group counters by coarse source (search, social, GitHub, direct or other). Parentheses list the only permitted properties. All other fields are forbidden.

- landing_viewed — homepage opens (source category).
- cta_used — estimator link activated (none).
- estimator_started — first workload edit or extraction attempt (none).
- workload_valid — all rows pass validation (none).
- estimate_completed — first fully priced dashboard appears (manual or AI import, start-to-result time bucket, offer category).
- intake_finished — each extraction attempt ends (success or bounded failure category).
- intake_failed ? first failed extraction in session (none).
- manual_fallback_used — first manual edit after failure (none).
- recommendation_opened — user expands evidence (none).
- report_published, meterline_lead_submitted, price_alert_submitted — confirmed new publication, inquiry or subscription respectively (none). Require a confirmed creation signal and exclude replays. Count the first per event per session.

Weekly, divide CTA uses, starts and valid sessions by landings. Review median time bucket and intake mix. Divide successful extractions by attempts and fallback sessions by failed sessions. Divide completing sessions with evidence opens or publications respectively by completing sessions for engagement and sharing conversion. Track monthly new alerts separately.

## Operational safeguards

Existing database records support restricted aggregate lead, report, revocation and email status counts. Daily AI utilization equals reserved plus settled micro-USD divided by 5,000,000 in budget_days. Provider acceptance does not prove delivery. Delivery tracking is absent.

Propose daily route counters for successes, failures and rate rejections per request, budget rejections per intake attempt and successful revocations per revoke attempt. Investigate spikes.

Never collect descriptions, emails, company names, snapshots, ownership credentials, revocation codes or digests, API keys, IPs, URLs, report identifiers or free text in analytics. Disable request logging and session replay. Retain aggregates for 90 days.
