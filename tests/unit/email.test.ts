import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { emailConfig, trustedOrigin } from "@/server/env";
import { dispatchReport, createDispatcher } from "@/server/email/dispatch";
import { sendReport } from "@/server/email/resend";
import { escapeHtml, reportEmail } from "@/server/email/template";
import { emailNotice } from "@/contracts/email";
import { catalogVersion } from "@/domain/catalog/types";
import { project } from "@/server/reports/projection";
import { privateSnapshot } from "@/server/reports/snapshot";
import { astra, date, deepseek, mistral } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
const origin = "https://reports.example.org";
const key = "re_" + "x".repeat(25);
const slug = "b".repeat(64);
const lead = crypto.randomUUID();
const dispatch = crypto.randomUUID();
const recipient = "reader@example.org";
const provider = crypto.randomUUID();
const zero = { peak: "0", offPeak: "0" };
const savings = { monthly: zero, annual: zero };
const row = { current: { provider: astra.provider, model: astra.model }, proposed: [],
  monthlyRequests: 1, inputTokens: 1, outputTokens: 0, monthlyInputTokens: "1",
  monthlyOutputTokens: "0", easyPercent: null, savings };
const snapshot = { version: 1, engineVersion: "tokenwise-v1", catalogVersion, evaluationDate: date,
  workloads: [row], totals: { priced: 1, savings,
    baseline: { peak: "0.000016", offPeak: "0.000008" },
    optimized: { peak: "0.000016", offPeak: "0.000008" },
    withCommitment: { peak: "0.0000128", offPeak: "0.0000064" },
    deltas: { replacement: zero, routing: zero, caching: zero, batch: zero,
      commitment: { peak: "0.0000032", offPeak: "0.0000016" } } } };
const claimed = { status: "claimed", dispatch, recipient, slug, snapshot };
const transport = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", key);
  vi.stubEnv("RESEND_FROM", "reports@example.org");
  vi.stubEnv("APP_BASE_URL", origin + "/");
  vi.stubEnv("REPORT_EMAIL_ENABLED", "true");
  vi.stubGlobal("fetch", transport.mockReset());
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("lazy configuration validates sender and canonical origin", () => {
  expect(emailConfig()).toEqual({ origin, key, from: "reports@example.org" });
  expect(fetch).not.toHaveBeenCalled();
});
test.each(["RESEND_API_KEY", "APP_BASE_URL", "RESEND_FROM"])("missing %s", name => {
  vi.stubEnv(name, undefined);
  expect(emailConfig).toThrow();
});
test("no sender headers or multiple recipients", () => {
  vi.stubEnv("RESEND_FROM", "a@example.org\r\nBcc: b@example.org");
  expect(emailConfig).toThrow();
});
test.each(["http://example.org", "https://x@evil.org", origin + "?url=x", origin + "/redirect",
  origin + "#x", "https://127.0.0.1", "javascript:alert(1)"])("unsafe origin %s", value => {
  expect(() => trustedOrigin(value)).toThrow();
});
test("safe HTML, plain text and exact matched financial scenarios", () => {
  expect(escapeHtml('<a href="x">&')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;");
  const { html, text } = reportEmail(origin, slug, snapshot);
  for (const version of [html,text]) {
    for (const value of [origin + "/r/" + slug, "All peak", "All off-peak", "$0.000008",
      "$0.0000128", "hypothetical", "conditional trials", "0%"]) expect(version).toContain(value);
    expect(version).not.toContain(recipient);
  }
  expect(text).not.toContain("<");
  expect(html).toContain('href="' + origin + '/r/' + slug + '"');
});
test("partial amounts are labeled and unpriced data cannot produce a total", () => {
  const partial = { ...snapshot, workloads: [row, { ...row, savings: null }] };
  expect(reportEmail(origin, slug, partial).text).toContain("Partial monthly subtotal for 1 of 2");
  expect(() => reportEmail(origin, slug, { ...partial, totals: null })).toThrow();
  expect(() => reportEmail(origin, slug, { ...snapshot, workloads: [{ ...row, savings: null }] })).toThrow();
});
test("unsafe slugs and private payloads are rejected", () => {
  for (const bad of ["", "../" + slug, origin, slug + '?a="x"'])
    expect(() => reportEmail(origin, bad, snapshot)).toThrow();
  expect(() => reportEmail(origin, slug, { ...snapshot, email: recipient })).toThrow();
});

function setup(first: unknown = claimed) {
  let record = first;
  const store = {
    claimEmail: vi.fn(async () => {
      const result = record;
      record = { status: "sending" };
      return result;
    }),
    finishEmail: vi.fn(async (dispatchId: string, status: string, providerId: string | null) => {
      expect(dispatchId).toBe(dispatch);
      expect(providerId).toBe(status === "accepted" ? provider : null);
      record = { status };
      return true;
    }),
  };
  const run = createDispatcher({ store, send: sendReport, admit: async () => true });
  return { store, run };
}
test("mock acceptance is persisted once across racing calls and replay", async () => {
  const { run, store } = setup();
  transport.mockResolvedValueOnce(Response.json({ id: provider }));
  expect(await Promise.all([run(lead), run(lead)])).toEqual(["accepted", "sending"]);
  expect(await run(lead)).toBe("accepted");
  expect(transport).toHaveBeenCalledOnce();
  const [url, init] = transport.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(init?.headers).toMatchObject({ "Idempotency-Key": "report/" + dispatch });
  expect(JSON.parse(String(init?.body)).to).toEqual([recipient]);
  expect(store.finishEmail).toHaveBeenCalledWith(dispatch, "accepted", provider);
  expect(emailNotice("accepted")).toContain("unconfirmed");
});
test.each(["not_requested","pending","sending","unknown","failed","accepted"])("no claim for %s", async status => {
  expect(await setup({ status }).run(lead)).toBe(status);
  expect(fetch).not.toHaveBeenCalled();
});
test.each([403,422,429,409,500])("sanitizes HTTP %i without retry", async status => {
  transport.mockResolvedValueOnce(new Response(key + recipient, { status }));
  const { run, store } = setup();
  const expected = [409,500].includes(status) ? "unknown" : "failed";
  expect(await run(lead)).toBe(expected);
  expect(await run(lead)).toBe(expected);
  expect(store.finishEmail).toHaveBeenCalledWith(dispatch, expected, null);
  expect(fetch).toHaveBeenCalledOnce();
});
test("network failures and malformed successes remain ambiguous", async () => {
  transport.mockRejectedValueOnce(new Error(key + recipient)).mockResolvedValueOnce(Response.json({ id: "bad" }));
  expect(await setup().run(lead)).toBe("unknown");
  expect(await setup().run(lead)).toBe("unknown");
});
test("timeout signal cancels the provider attempt", async () => {
  const controller = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
  transport.mockImplementationOnce(async (_, init) => {
    controller.abort();
    init?.signal?.throwIfAborted();
    return Response.json({ id: provider });
  });
  expect(await setup().run(lead)).toBe("unknown");
  expect(AbortSignal.timeout).toHaveBeenCalledWith(8000);
});
test("failed finalization never authorizes a new attempt", async () => {
  const { run, store } = setup();
  store.finishEmail.mockRejectedValueOnce(new Error(key));
  transport.mockResolvedValueOnce(Response.json({ id: provider }));
  expect(await run(lead)).toBe("unknown");
  expect(await run(lead)).toBe("sending");
  expect(fetch).toHaveBeenCalledOnce();
});
test("invalid persisted data fails before provider dispatch", async () => {
  expect(await setup({ ...claimed, slug: "bad" }).run(lead)).toBe("failed");
  expect(await setup(null).run(lead)).toBe("unknown");
  expect(fetch).not.toHaveBeenCalled();
});
test("live composition refuses dispatch even with configuration", async () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(await dispatchReport(lead)).toBe("disabled");
  vi.stubEnv("REPORT_EMAIL_ENABLED", "false");
  const { run, store } = setup();
  expect(await run(lead)).toBe("disabled");
  expect(store.claimEmail).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
test("matched qualified savings use exact costs and omit undefined percentages", () => {
  const totals = { ...snapshot.totals, baseline: { offPeak: "0", peak: "0.000032" },
    optimized: { offPeak: "0", peak: "0.000016" }, withCommitment: { offPeak: "0", peak: "0.0000128" } };
  const { text } = reportEmail(origin, slug, { ...snapshot, totals });
  expect(text).toContain("Estimated monthly savings $0.000016 (50%)");
  expect(text).not.toContain("$0.00 (");
  expect(text).not.toMatch(/Infinity|NaN/);
});

test("production delivery rejects the onboarding sender", () => {
  vi.stubEnv("RESEND_FROM", "onboarding@resend.dev");
  expect(emailConfig).toThrow();
});

test.each(["valid", "recipient", "slug", "previewDigest"])("partial dispatch binding %s", async field => {
  const { view, hash } = project(privateSnapshot([deepseek, mistral], date))!;
  const { store } = setup({ ...claimed, snapshot: view });
  const binding = { recipient, slug, previewDigest: hash, ...(field === "valid" ? {} : { [field]: "different" }) };
  const run = createDispatcher({ store, binding, send: sendReport, admit: async () => true });
  transport.mockResolvedValueOnce(Response.json({ id: provider }));
  const status = field === "valid" ? "accepted" : "failed";
  expect(await run(lead)).toBe(status);
  expect(await run(lead)).toBe(status);
  expect(transport).toHaveBeenCalledTimes(field === "valid" ? 1 : 0);
  if (field === "valid") {
    const body = JSON.parse(String(transport.mock.calls[0][1]?.body));
    for (const value of ["Partial monthly subtotal", "$231", "$462", origin + "/r/" + slug])
      expect(body.text).toContain(value);
    expect(body.html).not.toContain("tw1.");
  }
});
