import { afterEach, expect, test, vi } from "vitest";
import { POST as save } from "@/app/api/estimates/route";
import { POST as publish, DELETE } from "@/app/api/reports/route";
import { handleReport, loadReport, reportOrigin } from "@/server/reports/handler";
import { checkedPreview, digest, project } from "@/server/reports/projection";
import { privateSnapshot } from "@/server/reports/snapshot";
import { astra, date, reviewed, mistral, deepseek } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

const origin = "https://app.example.org";
const key = crypto.randomUUID();
const id = crypto.randomUUID();
const slug = "a".repeat(64);
const input = { workloads: [{ ...astra, name: "Sensitive" }], reviews: { [astra.id]: reviewed } };
const snapshot = privateSnapshot(input.workloads, date, input.reviews);
const preview = project(snapshot)!;
const ownerToken = "b".repeat(64);
const auth = { estimateId: id, ownerToken };
const shared = { ...auth, previewDigest: preview.hash, shareConsent: true };
const emailRequest = { email: "private@example.org", consent: true };

function request(body: unknown, headers = {}) {
  return new Request(origin + "/api/reports", { method: "POST", body: JSON.stringify(body),
    headers: { origin, "idempotency-key": key, "content-type": "application/json", ...headers } });
}

function repository() {
  const lead = crypto.randomUUID();
  let payload: string | null = null;
  return {
    saveEstimate: vi.fn(async (args: { p_preview: string; p_owner: string; p_snapshot: string }) =>
      args.p_owner ? { code: "saved", id } : null),
    publish: vi.fn(async (args: { p_owner: string; p_digest: string; p_email: string | null }) => {
      if (args.p_owner !== digest(ownerToken)) return { code: "unauthorized" };
      if (args.p_digest !== preview.hash) return { code: "stale_preview" };
      const created = !payload;
      if (payload && payload !== JSON.stringify(args)) return { code: "conflict" };
      payload = JSON.stringify(args);
      return { code: "published", slug, created, lead: args.p_email ? lead : null };
    }),
    revoke: vi.fn(async (args: { p_owner: string }) => ({
      code: args.p_owner === digest(ownerToken) ? "revoked" : "unauthorized",
    })),
  };
}

test("only server computation and token digest enter persistence", async () => {
  const store = repository();
  const res = await handleReport(request(input), "estimate", store, origin);
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toContain("no-store");
  const value = await res.json();
  const [args] = store.saveEstimate.mock.calls[0];
  expect(value.ownerToken).toMatch(/^[a-f0-9]{64}$/);
  expect(args.p_owner).toBe(digest(value.ownerToken));
  expect(JSON.stringify(args)).not.toContain(value.ownerToken);
  expect(JSON.parse(args.p_snapshot).result_json.total.baseline.peak).toBe("3200");
  expect(value.preview.totals.savings.monthly.peak).toBe("2000");
  expect(value.previewDigest).toBe(digest(args.p_preview));
  expect(args.p_preview).not.toMatch(/Sensitive|workload-1|owner|email/);
  expect(store.publish).not.toHaveBeenCalled();
});
test.each([{ total: "0" }, { owner_digest: slug }, { estimateId: id }, { workloads: [] },
  { reviews: { [astra.id]: { ...reviewed, price: 3 } } }])("rejects forged estimate %#", async patch => {
  const store = repository();
  expect((await handleReport(request({ ...input, ...patch }), "estimate", store, origin)).status).toBe(422);
  expect(store.saveEstimate).not.toHaveBeenCalled();
});
test("exact matched partial subtotals and unavailable workloads", async () => {
  const result = project(privateSnapshot([deepseek, mistral], date))!;
  expect(result.view.totals.baseline).toEqual({ peak: "462", offPeak: "231" });
  expect(result.view.totals.priced).toBe(1);
  expect(result.view.workloads[1].savings).toBeNull();
  expect(project(privateSnapshot([mistral], date))).toBeNull();
  const res = await handleReport(request({ workloads: [mistral], reviews: {} }), "estimate", repository(), origin);
  expect((await res.json()).code).toBe("unpriced");
});
test("nested private fields and inconsistent numeric projections fail independently", () => {
  const view = structuredClone(preview.view);
  expect(checkedPreview({ ...view, catalogVersion: "2026-12-15-r2" }).view.catalogVersion).toBe("2026-12-15-r2");
  expect(() => checkedPreview({ ...view, catalogVersion: "unknown" })).toThrow();
  expect(checkedPreview(Object.fromEntries(Object.entries(view).reverse())).hash).toBe(preview.hash);
  expect(() => checkedPreview({ ...view, email: emailRequest.email })).toThrow();
  view.workloads[0].monthlyInputTokens = "0";
  expect(() => checkedPreview(view)).toThrow();
  const altered = structuredClone(preview.view);
  Object.assign(altered.workloads[0].current, { role: "CEO" });
  expect(() => checkedPreview(altered)).toThrow();
  const financial = structuredClone(preview.view);
  financial.totals.savings.annual.peak = "10";
  expect(() => checkedPreview(financial)).toThrow();
});
test.each([{ shareConsent: false }, { shareConsent: undefined }, { owner_digest: slug },
  { emailRequest: { email: emailRequest.email } }, { emailRequest: { email: "bad", consent: true } },
  { url: origin }, { preview: preview.view }])("consent and field checks %#", async patch => {
  const store = repository();
  expect((await handleReport(request({ ...shared, ...patch }), "publish", store, origin)).status).toBe(422);
  expect(store.publish).not.toHaveBeenCalled();
});
test("other owners and stale previews cannot publish or revoke", async () => {
  const store = repository();
  expect((await handleReport(request({ ...shared, ownerToken: slug }), "publish", store, origin)).status).toBe(404);
  expect((await handleReport(request({ ...shared, previewDigest: slug }), "publish", store, origin)).status).toBe(409);
  expect((await handleReport(request({ ...auth, ownerToken: slug }), "revoke", store, origin)).status).toBe(404);
  expect((await handleReport(request(auth), "revoke", store, origin)).status).toBe(200);
});
test("publication reuses one URL and conflicts on changed consent", async () => {
  const store = repository(), send = vi.fn();
  for (const status of [201, 200]) {
    const response = await handleReport(request(shared), "publish", store, origin, send);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ code: "published", url: origin + "/r/" + slug, emailStatus: "not_requested" });
  }
  expect((await handleReport(request({ ...shared, emailRequest }), "publish", store, origin, send)).status).toBe(409);
  expect(send).not.toHaveBeenCalled();
});
test("email receives only the associated lead after commit and failure preserves publication", async () => {
  const store = repository();
  const send = vi.fn().mockRejectedValue(new Error(emailRequest.email));
  const response = await handleReport(request({ ...shared, emailRequest }), "publish", store, origin, send);
  expect(await response.json()).toEqual({ code: "published", url: origin + "/r/" + slug, emailStatus: "unknown" });
  expect(store.publish.mock.calls[0][0]).toMatchObject({ p_email_consent: true, p_digest: preview.hash });
  expect(send).toHaveBeenCalledWith((await store.publish.mock.results[0].value).lead);
  expect(send.mock.invocationCallOrder[0]).toBeGreaterThan(store.publish.mock.invocationCallOrder[0]);
  const replay = await handleReport(request({ ...shared, emailRequest }), "publish", store, origin, send);
  expect(replay.status).toBe(200);
  expect(send).toHaveBeenCalledTimes(1);
});
test("public read preserves historical values and rejects missing, expired, revoked or corrupt data", async () => {
  const read = vi.fn().mockResolvedValue({ snapshot: preview.view, digest: preview.hash });
  expect(await loadReport("invalid", read)).toBeNull();
  expect(read).not.toHaveBeenCalled();
  expect(await loadReport(slug, read)).toEqual(preview.view);
  for (const data of [null, { code: "expired" }, { code: "revoked" }, { snapshot: preview.view, digest: slug },
    { snapshot: snapshot.result_json, digest: preview.hash }])
    expect(await loadReport(slug, read.mockResolvedValueOnce(data))).toBeNull();
});
test("bounded input and sanitized unavailable response", async () => {
  const store = repository();
  expect((await handleReport(request("x".repeat(33000)), "estimate", store, origin)).status).toBe(413);
  expect((await handleReport(request(input, { origin: "null" }), "estimate", store, origin)).status).toBe(403);
  store.publish.mockRejectedValue(new Error(emailRequest.email));
  const send = vi.fn();
  expect(await (await handleReport(request(shared), "publish", store, origin, send)).json()).toEqual({ code: "unavailable" });
  expect(send).not.toHaveBeenCalled();
});
test("localhost is development-only and production mutations fail closed", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  expect(reportOrigin()).toBe("http://localhost:3000");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("REPORT_TEST_TOKEN", slug);
  expect(reportOrigin).toThrow();
  for (const route of [save, publish, DELETE])
    expect((await route(request(input, { authorization: "Bearer " + slug }))).status).toBe(503);
});
