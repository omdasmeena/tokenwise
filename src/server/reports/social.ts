import "server-only";
import type { Metadata } from "next";
import { decimal } from "@/domain/catalog/types";
import { displayUsd, savings } from "@/domain/cost/money";
import { reportOrigin } from "./handler";
import type { PublicSnapshotV1 } from "./snapshot";

export const size = { width: 1200, height: 630 };
export const alt = "TokenWise report comparing estimated monthly AI costs and potential savings in USD";
export const title = "AI Cost Optimization Report";
const description = "Compare estimated monthly AI costs, potential savings and a separate hypothetical commitment scenario.";

const base: Metadata = {
  title: title + " | TokenWise",
  description,
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  // Suppress Next's automatic file-derived URL without a trusted origin.
  openGraph: { images: [] }, twitter: { images: [] },
};

export const unavailableMetadata: Metadata = {
  ...base, title: "Report unavailable | TokenWise", description: "This shared report is unavailable.",
};

export function socialMetadata(slug: string, available: boolean): Metadata {
  if (!available || !/^[a-f0-9]{64}$/.test(slug)) return unavailableMetadata;
  let origin;
  try { origin = reportOrigin(); } catch { return base; }
  const url = origin + "/r/" + slug;
  const images = [{ url: url + "/opengraph-image", ...size, type: "image/png", alt }];
  const social = { title: title + " | TokenWise", description, images };
  return {
    ...base, metadataBase: new URL(origin),
    openGraph: { ...social, type: "website", siteName: "TokenWise", url },
    twitter: { ...social, card: "summary_large_image" },
  };
}

// Bound the label width without converting decimal strings to floating point.
function money(value: string, exact = false) {
  const rounded = displayUsd(decimal(value));
  if (!exact && rounded.length <= 15 && (rounded !== "$0.00" || !/[1-9]/.test(value))) return rounded;
  if (value.length <= 14) return "$" + value;
  if (!/[1-9]/.test(value)) return "$0.00";
  const digits = value.replace(".", "");
  const first = digits.search(/[1-9]/);
  const exponent = value.split(".")[0].length - first - 1;
  const significant = digits.slice(first);
  const prefix = /[1-9]/.test(significant.slice(5)) ? "~" : "";
  return prefix + "$" + significant[0] + "." + significant.slice(1, 5).padEnd(4, "0") + "e" + exponent;
}

export function socialSummary({ totals, workloads, catalogVersion, evaluationDate }: PublicSnapshotV1) {
  const varied = [totals.baseline, totals.optimized, totals.withCommitment].some(v => v.offPeak !== v.peak);
  const periods = varied ? ["offPeak", "peak"] as const : ["offPeak"] as const;
  function amounts(pair: Record<keyof typeof totals.baseline, string>) {
    const exact = pair.offPeak !== pair.peak &&
      displayUsd(decimal(pair.offPeak)) === displayUsd(decimal(pair.peak));
    return { offPeak: money(pair.offPeak, exact), peak: money(pair.peak, exact) };
  }
  const baseline = amounts(totals.baseline);
  const optimized = amounts(totals.optimized);
  const saved = amounts(totals.savings.monthly);
  const extra = amounts(totals.deltas.commitment);
  const partial = totals.priced < workloads.length;
  return {
    catalogVersion, evaluationDate,
    disclosure: "Hypothetical commitment savings are separate. Actual pricing and savings may vary.",
    coverage: partial ? "Partial subtotal \u00b7 " + totals.priced + " of " + workloads.length + " priced"
      : workloads.length + (workloads.length === 1 ? " workload" : " workloads"),
    scenarios: periods.map(p => {
      const change = savings(decimal(totals.baseline[p]), decimal(totals.optimized[p]));
      return {
        label: varied ? p === "peak" ? "All peak" : "All off-peak" : "Monthly estimate",
        baseline: baseline[p], optimized: optimized[p],
        saved: saved[p],
        percent: change.percent ? change.percent.display + "%" : null,
        extra: extra[p],
      };
    }),
  };
}
