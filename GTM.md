# TokenWise go-to-market strategy

## A bill that needs explaining

Start with the backend lead at a seed-stage B2B support software company. Their chatbot rollout has pushed up the monthly API invoice. Finance wants an explanation before the next budget meeting. The engineer searches “LLM API cost calculator batch vs caching” and needs one defensible experiment that will preserve response quality.

The product should answer the first question without asking for an email. Show a worked support workload, let the engineer replace every assumption and link the pricing sources. Label the commitment scenario separately so the engineer can explain how much of the opportunity depends on a contract. This positioning is a hypothesis pending real customer conversations.

## First 100 users in 30 days

Spend no cash on distribution. Define a new user as a person completing their first fully priced estimate. Count session completions as a proxy where unique people cannot be measured. Do not count repeat reports as new customers.

1. **Days 1–7, developer communities.** Publish a reproducible example on GitHub. Share the arithmetic on Show HN and r/LocalLLaMA where permitted. Ask which assumption breaks on readers’ workloads. A good week is 40 visits, 15 completed estimates, three evidence opens and one consented inquiry if signup is available.
2. **Days 8–14, organic search.** Publish a worked batch-versus-live guide with a downloadable input table. Target 25 additional completions. Compare exits before and after the token fields to decide where examples help most.
3. **Days 15–21, LinkedIn.** Invite 40 engineering leads individually to check a recurring workload before their next budget review. Target 20 new completions. If responses are sparse, narrow outreach to teams discussing a recent support rollout.
4. **Days 22–30, Meterline gateway invoices.** Offer an opt-in cost review beside a customer’s actual gateway bill. Only Meterline controls this distribution surface. Link to manual entry without putting customer data in the URL. Target 40 new completions. This requires a partnership. Without it the plan falls 40 short.

These assumptions sum to 100. Measure each source separately. If fewer than 15 finish in the first week, observe three attempts before adding traffic.

## From report to conversation

Follow the [dashboard rules](src/lib/dashboard.ts) for complete estimates. Already-efficient workloads get the price-alert option first. Otherwise, compare monthly savings including the separate hypothetical 20% commitment discount against both peak and off-peak scenarios.

- Above $1,000, invite an inquiry about fictional Meterline committed capacity.
- Below $50, offer a price-alert subscription.
- From $50 through $1,000 inclusive, show standard results without either pitch.

Withhold targeted offers on partial results or conflicting classifications. Count only distinct, consented, eligible Meterline inquiries as qualified leads. Keep alerts and transactional report email separate. Public writes and delivery remain closed. Run conversion experiments only after activation and privacy review.

## Research status

Three primary customer interviews are pending. Task 29 remains open. Difficulty reconciling bills, willingness to share estimates and interest in commitments are hypotheses. Ask about the last actual pricing decision, who approved it and what prevented a change.
