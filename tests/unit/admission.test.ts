import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { admit, limitScript, normalizeIp } from "@/server/admission";
import { POST as estimate } from "@/app/api/estimates/route";
import { POST as publish, DELETE } from "@/app/api/reports/route";
import { POST as lead } from "@/app/api/leads/route";
import { POST as intake } from "@/app/api/intake/route";
import { database } from "@/server/db";
import { project } from "@/server/reports/projection";
import { privateSnapshot } from "@/server/reports/snapshot";
import { astra, date, deepseek, mistral } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
const origin = "https://app.example.org";
const ip = "192.0.2.18";
const email = "person@example.org";
const auth = { estimateId: crypto.randomUUID(), ownerToken: "b".repeat(64) };
const share = { ...auth, previewDigest: "a".repeat(64), shareConsent: true, emailRequest: { email, consent: true } };
const input = { workloads: [astra], reviews: {} };
const alert = { ...input, email, purpose: "price_alert", consent: "price_alert" };
const redis = vi.fn<typeof fetch>();
function request(body: unknown, headers = {}) {
  return new Request(origin + "/api", { method: "POST", headers: { origin, "x-vercel-forwarded-for": ip,
    "content-type": "application/json", "idempotency-key": crypto.randomUUID(), ...headers }, body: JSON.stringify(body) });
}
beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  for (const [k, v] of Object.entries({
    VERCEL: "1", VERCEL_ENV: "production", PUBLIC_MUTATIONS_ENABLED: "true", TRUST_VERCEL_PROXY: "true",
    RATE_LIMIT_SECRET: "a".repeat(64), APP_BASE_URL: origin, UPSTASH_REDIS_REST_URL: "https://test.upstash.io",
    UPSTASH_REDIS_REST_TOKEN: "dummy".repeat(8), AI_INTAKE_ENABLED: "true", REPORT_EMAIL_ENABLED: "false",
  })) vi.stubEnv(k, v);
  redis.mockReset().mockImplementation(async () => Response.json({ result: 0 }));
  vi.stubGlobal("fetch", redis);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test.each([["::ffff:c000:212", ip], ["::ffff:192.0.2.18", ip], [ip, ip],
  ["2001:0DB8:0000:0000::1", "2001:db8::1"]])("canonical IP %s", (raw, expected) => {
  expect(normalizeIp(raw)).toBe(expected);
});
test.each(["", "127.1", "010.0.0.1", "a,b", "fe80::1%eth0", "192.0.2.1:8080"])("reject %s", value => {
  expect(() => normalizeIp(value)).toThrow();
});
test.each(["TRUST_VERCEL_PROXY", "VERCEL_ENV", "VERCEL", "UPSTASH_REDIS_REST_TOKEN",
  "UPSTASH_REDIS_REST_URL", "RATE_LIMIT_SECRET"])("missing %s blocks all writes", async name => {
  vi.stubEnv(name, "");
  expect((await estimate(request(input))).status).toBe(503);
  expect(redis).not.toHaveBeenCalled();
});
test("forwarding headers cannot supply identity or change deployment origin", async () => {
  const headers = { "x-vercel-forwarded-for": "", "x-forwarded-for": ip, "x-real-ip": ip };
  expect((await publish(request(share, headers))).status).toBe(503);
  expect((await publish(request(share, { origin: "https://evil.example" }))).status).toBe(403);
  expect((await estimate(request({ ...input, workloads: [{}] }))).status).toBe(422);
  expect((await lead(request({ ...alert, consent: false }))).status).toBe(422);
  expect(redis).not.toHaveBeenCalled();
});
test("one atomic script checks both windows without exposing IP or recipient", async () => {
  await admit(request(input), "intake");
  await admit(request(input), "email", email);
  await admit(request(input, { "x-vercel-forwarded-for": "2001:db8::1" }), "email", email.toUpperCase());
  const calls = redis.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(calls[0]).toEqual(["EVAL", limitScript, 2, expect.any(String), expect.any(String), 5, 60, 20, 86400]);
  expect(calls[1].slice(-4)).toEqual([5, 3600, 2, 3600]);
  expect(calls[1][4]).toBe(calls[2][4]);
  expect(calls[1][3]).not.toBe(calls[2][3]);
  expect(JSON.stringify(calls)).not.toContain(email);
  expect(JSON.stringify(calls)).not.toContain(ip);
  expect(redis.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "no-store", signal: expect.any(AbortSignal) });
});
test("route policies propagate the actual longest TTL before any persistence", async () => {
  redis.mockImplementation(async () => Response.json({ result: 317 }));
  const cases = [
    [estimate, input, [30, 60]], [lead, alert, [5, 3600]], [publish, share, [10, 60, 5, 3600]],
    [DELETE, auth, [10, 60]], [intake, { description: "sample" }, [5, 60, 20, 86400]],
  ] as const;
  for (const [handler, body, policy] of cases) {
    const response = await handler(request(body));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("317");
    expect(JSON.parse(String(redis.mock.calls.at(-1)?.[1]?.body)).slice(-policy.length)).toEqual(policy);
  }
  expect(redis).toHaveBeenCalledTimes(5);
});
test("timeout, outage and invalid limiter responses stay private", async () => {
  redis.mockRejectedValueOnce(new DOMException("sensitive", "TimeoutError"))
    .mockResolvedValueOnce(Response.json({ error: "sensitive" }, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ result: -1 }))
    .mockResolvedValueOnce(new Response('{"result":1e-999}'));
  for (let i = 0; i < 4; i++) {
    const response = await estimate(request(input));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("sensitive");
  }
});
test("disabled email cannot persist a pending delivery or prevent link-only sharing", async () => {
  const save = vi.spyOn(database, "publish").mockResolvedValue({
    code: "published", slug: "a".repeat(64), created: true, lead: null,
  });
  const rejected = await publish(request(share));
  expect(rejected.status).toBe(422);
  expect(await rejected.json()).toMatchObject({ code: "email_disabled" });
  expect(save).not.toHaveBeenCalled();
  const link = await publish(request({ ...share, emailRequest: undefined }));
  expect(link.status).toBe(201);
  expect(await link.json()).toMatchObject({ emailStatus: "not_requested" });
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ p_email: null, p_email_consent: false }));
});
test("publication survives recipient throttling and replay never reclaims email", async () => {
  vi.stubEnv("REPORT_EMAIL_ENABLED", "true");
  const record = { code: "published", slug: "a".repeat(64), lead: crypto.randomUUID(), emailStatus: "pending" };
  vi.spyOn(database, "publish").mockResolvedValueOnce({ ...record, created: true })
    .mockResolvedValueOnce({ ...record, created: false });
  const claim = vi.spyOn(database, "claimEmail");
  redis.mockResolvedValueOnce(Response.json({ result: 0 })).mockResolvedValueOnce(Response.json({ result: 45 }));
  const response = await publish(request(share));
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ emailStatus: "disabled", url: origin + "/r/" + record.slug });
  expect((await publish(request(share))).status).toBe(200);
  expect(redis).toHaveBeenCalledTimes(3);
  expect(claim).not.toHaveBeenCalled();
});
test("unapproved Gemini model is blocked after rate admission, before budget or provider", async () => {
  vi.stubEnv("GEMINI_API_KEY", "dummy");
  vi.stubEnv("GEMINI_INTAKE_MODEL", "gemini-fixture");
  const budget = vi.spyOn(database, "budget");
  const response = await intake(request({ description: "valid description" }));
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe("safeguards_unavailable");
  expect(redis).toHaveBeenCalledTimes(1);
  expect(budget).not.toHaveBeenCalled();
});

test("accepted requests reach restricted adapters after admission", async () => {
  vi.spyOn(database, "saveEstimate").mockResolvedValue({ code: "saved", id: auth.estimateId });
  vi.spyOn(database, "captureLead").mockResolvedValue("accepted");
  expect((await estimate(request(input))).status).toBe(200);
  expect((await lead(request(alert))).status).toBe(200);
  expect(redis).toHaveBeenCalledTimes(2);
});

test("management code requests fail closed on limiter and database errors", async () => {
  const data = { managementCode: "tw1." + "b".repeat(64) + "." + "c".repeat(64) };
  const revoke = vi.spyOn(database, "revokeByCode").mockRejectedValue(new Error("private"));
  redis.mockResolvedValueOnce(Response.json({ result: 7 })).mockRejectedValueOnce(new Error("private"));
  expect((await DELETE(request(data))).status).toBe(429);
  expect((await DELETE(request(data))).status).toBe(503);
  expect(revoke).not.toHaveBeenCalled();
  const outage = await DELETE(request(data));
  expect(outage.status).toBe(503);
  expect(await outage.text()).not.toContain("private");
  expect(revoke).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(redis.mock.calls)).not.toContain(data.managementCode);
});

test.each(["accepted", "failed", "unknown"] as const)("protected partial publication with %s email", async status => {
  vi.stubEnv("REPORT_EMAIL_ENABLED", "true");
  vi.stubEnv("RESEND_API_KEY", "re_" + "x".repeat(20));
  vi.stubEnv("RESEND_FROM", "reports@example.org");
  const { view, hash } = project(privateSnapshot([deepseek, mistral], date))!;
  const record = { code: "published", managed: true, slug: "a".repeat(64), lead: crypto.randomUUID() };
  const provider = crypto.randomUUID(), dispatch = crypto.randomUUID();
  vi.spyOn(database, "publish").mockResolvedValueOnce({ ...record, created: true, emailStatus: "pending" })
    .mockResolvedValueOnce({ ...record, created: false, emailStatus: status });
  const claim = vi.spyOn(database, "claimEmail").mockResolvedValue({
    status: "claimed", dispatch, recipient: email, slug: record.slug, snapshot: view,
  });
  const finish = vi.spyOn(database, "finishEmail").mockResolvedValue(true);
  redis.mockImplementation(async url => {
    if (url === "https://test.upstash.io") return Response.json({ result: 0 });
    if (status === "unknown") throw new DOMException("timeout", "TimeoutError");
    return Response.json({ id: provider }, { status: status === "accepted" ? 200 : 422 });
  });
  const retry = request({ ...share, previewDigest: hash });
  const first = await publish(retry.clone());
  expect(first.status).toBe(201);
  const result = await first.json();
  expect(result).toMatchObject({ emailStatus: status, url: origin + "/r/" + record.slug });
  expect(await (await publish(retry)).json()).toEqual(result);
  expect(claim).toHaveBeenCalledExactlyOnceWith(record.lead);
  expect(finish).toHaveBeenCalledExactlyOnceWith(dispatch, status, status === "accepted" ? provider : null);
  expect(redis.mock.calls.map(([url]) => url)).toEqual(["https://test.upstash.io", "https://test.upstash.io",
    "https://api.resend.com/emails", "https://test.upstash.io"]);
  const body = String(redis.mock.calls[2][1]?.body);
  expect(body).toContain(result.url);
  expect(body).toContain("Partial monthly subtotal");
  expect(body).not.toContain(result.managementCode.split(".")[2]);
});
