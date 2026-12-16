import "server-only";
import { decimal } from "@/domain/catalog/types";
import { savings } from "@/domain/cost/money";
import { usd } from "@/lib/dashboard";
import { trustedOrigin } from "../env";
import { publicSnapshotV1 } from "../reports/snapshot";

export function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function reportEmail(origin: string, slug: string, snapshot: unknown) {
  if (!/^[a-f0-9]{64}$/.test(slug)) throw new Error("Invalid report");
  const url = trustedOrigin(origin) + "/r/" + slug;
  const { totals, workloads, evaluationDate } = publicSnapshotV1.parse(snapshot);
  if (totals.priced !== workloads.filter(row => row.savings !== null).length)
    throw new Error("Inconsistent coverage");
  const partial = totals.priced < workloads.length;
  const varied = [totals.baseline, totals.optimized, totals.withCommitment].some(a => a.offPeak !== a.peak);
  const lines = [partial ? "Partial monthly subtotal for " + totals.priced + " of " + workloads.length +
    " workloads. Unpriced usage is excluded." : "Monthly estimate in USD",
    "Pricing date " + evaluationDate];
  for (const period of ["offPeak", "peak"] as const) {
    if (!varied && period === "peak") break;
    const original = decimal(totals.baseline[period]);
    const optimized = decimal(totals.optimized[period]);
    const final = decimal(totals.withCommitment[period]);
    const saved = savings(original, optimized);
    if (saved.loss || savings(optimized, final).loss) throw new Error("Inconsistent costs");
    if (varied) lines.push(period === "peak" ? "All peak" : "All off-peak");
    lines.push("Original spend " + usd(original), "Qualified optimized spend " + usd(optimized),
      "Estimated monthly savings " + usd(saved.amount) + (saved.percent ? " (" + saved.percent.display + "%)" : ""),
      "With hypothetical commitment " + usd(final));
  }
  lines.push("Savings exclude conditional trials and the hypothetical Meterline discount. The separate commitment scenario assumes 20% off qualified spend.",
    "Actual pricing, timing and usage may vary. Savings are estimates.",
    "You requested this report. Anyone with the link can view it until it expires or is revoked.");
  const subject = "Your TokenWise cost report";
  const text = [subject, ...lines, "View report", url].join("\n\n");
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f5f5fa;color:#182036;font:16px/1.5 Arial,sans-serif">
<main style="max-width:540px;margin:auto;background:white;padding:24px;overflow-wrap:anywhere">
<strong style="color:#5731bc">TokenWise</strong><h1 style="font-size:24px">Your cost report</h1>
${lines.map(line => '<p style="margin:12px 0">' + escapeHtml(line) + '</p>').join("")}
<a style="display:inline-block;background:#5731bc;color:white;padding:12px 20px;border-radius:8px" href="${escapeHtml(url)}">View report</a>
</main></body></html>`;
  return { subject, text, html };
}
