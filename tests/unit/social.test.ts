import { decimal } from "@/domain/catalog/types";
import { afterEach, expect, test, vi } from "vitest";
import Image from "@/app/r/[slug]/opengraph-image";
import { database } from "@/server/db";
import { checkedPreview, project } from "@/server/reports/projection";
import { privateSnapshot } from "@/server/reports/snapshot";
import { socialMetadata, socialSummary } from "@/server/reports/social";
import { astra, date, deepseek, mistral, reviewed } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const slug = "a".repeat(64);
const getImage = (value = slug) => Image({ params: Promise.resolve({ slug: value }) });
const fixed = project(privateSnapshot([{ ...astra, name: "Private seed" }], date, { [astra.id]: reviewed }))!;
const partial = project(privateSnapshot([deepseek, mistral], date))!;

test("fixed savings exclude the extra hypothetical commitment", () => {
  const summary = socialSummary(fixed.view);
  expect(summary.disclosure).toContain("Hypothetical commitment savings are separate");
  expect(summary.evaluationDate).toBe(date);
  expect(summary.catalogVersion).toBe(fixed.view.catalogVersion);
  expect(summary.scenarios).toEqual([{ label: "Monthly estimate", baseline: "$3,200.00",
    optimized: "$1,200.00", saved: "$2,000.00", percent: "62.5%", extra: "$240.00" }]);
  expect(JSON.stringify(summary)).not.toMatch(/Private seed|workload-1|ownerToken/);
});

test("partial matched pricing keeps each commitment with its own baseline", () => {
  const summary = socialSummary(partial.view);
  expect(summary.coverage).toContain("Partial subtotal");
  expect(summary.coverage).toContain("1 of 2");
  expect(summary.scenarios).toEqual([
    { label: "All off-peak", baseline: "$231.00", optimized: "$231.00", saved: "$0.00", percent: "0%", extra: "$46.20" },
    { label: "All peak", baseline: "$462.00", optimized: "$462.00", saved: "$0.00", percent: "0%", extra: "$92.40" },
  ]);
});

function unchanged(offPeak: string, peak = offPeak) {
  const view = structuredClone(partial.view);
  const t = view.totals;
  t.baseline = t.optimized = t.withCommitment = { offPeak: decimal(offPeak), peak: decimal(peak) };
  t.deltas.commitment = { offPeak: "0", peak: "0" };
  return checkedPreview(view);
}

test("zero expenditure has no percentage", () => {
  expect(socialSummary(unchanged("0").view).scenarios[0]).toMatchObject({ baseline: "$0.00", percent: null });
});
test("sub-cent differences survive cent rounding", () => {
  expect(socialSummary(unchanged("0.001", "0.002").view).scenarios.map(s => s.baseline))
    .toEqual(["$0.001", "$0.002"]);
});
test("huge and tiny decimals fit the card without float conversion", () => {
  const values = socialSummary(unchanged("0." + "0".repeat(40) + "1", "9".repeat(70)).view);
  expect(values.scenarios.map(s => s.baseline)).toEqual(["$1.0000e-41", "~$9.9999e69"]);
});

test("metadata advertises only the trusted canonical public image", () => {
  vi.stubEnv("APP_BASE_URL", "https://reports.example.org/");
  const meta = socialMetadata(slug, true);
  const url = "https://reports.example.org/r/" + slug + "/opengraph-image";
  expect(meta.openGraph).toMatchObject({ images: [{ url, width: 1200, height: 630, type: "image/png",
    alt: expect.stringContaining("TokenWise") }] });
  expect(meta.twitter).toMatchObject({ card: "summary_large_image", images: [{ url }] });
  expect(meta.robots).toMatchObject({ index: false, follow: false });
  expect(meta.referrer).toBe("no-referrer");
  expect(JSON.stringify(meta)).not.toMatch(/Private seed|3200|ownerToken|@/);
  for (const unavailable of [socialMetadata(slug, false), socialMetadata("../bad", true)]) {
    expect(JSON.stringify(unavailable)).not.toContain("/r/");
    expect(unavailable.openGraph?.images).toEqual([]);
  }
});
test.each(["http://localhost:3000", "https://a.example/path", "https://evil.example@trusted.example", ""])(
  "production suppresses image links for invalid origin %s", origin => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_BASE_URL", origin);
    expect(socialMetadata(slug, true).twitter?.images).toEqual([]);
  });
test("loopback metadata works in development only", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  expect(JSON.stringify(socialMetadata(slug, true))).toContain("http://localhost:3000/r/");
});

test.each(["invalid", "missing", "expired", "revoked", "corrupt", "private", "outage"])(
  "%s returns a generic non-cacheable image error", async reason => {
    const read = vi.spyOn(database, "readReport").mockResolvedValue(null);
    if (reason === "outage") read.mockRejectedValue(new Error("Private seed"));
    const snapshot = structuredClone(fixed.view);
    if (reason === "private") Object.assign(snapshot.workloads[0].current, { email: "Private seed" });
    if (reason === "private" || reason === "corrupt")
      read.mockResolvedValue({ snapshot, digest: reason === "private" ? fixed.hash : slug });
    const response = await getImage(reason === "invalid" ? "../bad" : slug);
    expect(read).toHaveBeenCalledTimes(reason === "invalid" ? 0 : 1);
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.text()).toBe("Report unavailable");
  });

test("image is a real non-cacheable PNG and rechecks revocation", async () => {
  vi.spyOn(database, "readReport").mockResolvedValueOnce({ snapshot: fixed.view, digest: fixed.hash })
    .mockResolvedValueOnce(null);
  const response = await getImage();
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-type")).toBe("image/png");
  const bytes = Buffer.from(await response.arrayBuffer());
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
  expect((await getImage()).status).toBe(404);
});
