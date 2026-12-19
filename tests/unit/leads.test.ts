import { expect, test, vi } from "vitest";
import { submitLead } from "@/server/leads/handler";
import { POST } from "@/app/api/leads/route";
import { createDatabase } from "@/server/db";
import type { LeadArgs } from "@/server/leads/verify";
import { astra, deepseek, mistral, reviewed } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));

const origin = "https://example.org";
const key = "81111111-1111-4111-8111-111111111111";
const inquiry = {
  email: " Test@Example.org ", company: " Team ", role: " Dev ", spendBand: "Under $1,000",
  purpose: "meterline", consent: "meterline", workloads: [astra], reviews: { [astra.id]: reviewed },
};
const alert = { ...inquiry, purpose: "price_alert", consent: "price_alert", reviews: {} };
function request(value: unknown, headers = {}) {
  return new Request(origin + "/api/leads", {
    method: "POST", headers: { origin, "content-type": "application/json", "idempotency-key": key, ...headers },
    body: typeof value === "string" ? value : JSON.stringify(value),
  });
}

function repository() {
  const keys = new Map<string, string>();
  const alerts = new Set<string>();
  const records: LeadArgs[] = [];
  const save = vi.fn(async (args: LeadArgs) => {
    const previous = keys.get(args.p_request);
    if (previous) return previous === args.p_payload ? "accepted" as const : "conflict" as const;
    keys.set(args.p_request, args.p_payload);
    const fields = JSON.parse(args.p_contact);
    if (fields.purpose !== "price_alert" || !alerts.has(fields.email)) records.push(args);
    if (fields.purpose === "price_alert") alerts.add(fields.email);
    return "accepted" as const;
  });
  return { records, save };
}

test("Meterline uses private, recomputed money and returns no contacts, IDs or delivery claims", async () => {
  const { save, records } = repository();
  const response = await submitLead(request(inquiry), save);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ code: "accepted" });
  expect(JSON.parse(records[0].p_contact)).toMatchObject({ email: "test@example.org", company: "Team", role: "Dev" });
  expect(records[0].p_snapshot).not.toContain("test@example.org");
  const snapshot = JSON.parse(records[0].p_snapshot);
  expect(snapshot.result_json.total.baseline.peak).toBe("3200");
  expect(snapshot.result_json.total.commitment.hypothetical).toBe(true);
});

test("efficient price alerts preserve both time bands", async () => {
  const { save, records } = repository();
  expect((await submitLead(request({ ...alert, workloads: [deepseek] }), save)).status).toBe(200);
  expect(JSON.parse(records[0].p_snapshot).result_json.total.baseline).toEqual({ offPeak: "231", peak: "462" });
});

test.each([
  { email: "bad" }, { email: "x".repeat(250) + "@example.org" }, { role: "x".repeat(101) }, { company: "x".repeat(101) },
  { consent: undefined }, { consent: true }, { consent: "price_alert" }, { purpose: "save_report" },
  { estimated_min_usd: "-1" }, { spendBand: "-0.001" }, { savings: "1001" }, { price: 0 },
  { estimateId: key }, { reportSlug: "x" }, { owner_digest: "a".repeat(64) }, { extra: true },
  { reviews: {} }, { workloads: [astra, mistral] }, { workloads: [{ ...astra, price: "1" }] },
])("rejects invalid submission %# before persistence", async patch => {
  const { save } = repository();
  expect((await submitLead(request({ ...inquiry, ...patch }), save)).status).toBe(422);
  expect(save).not.toHaveBeenCalled();
});

test("rejects malformed and oversized streams, foreign origins, wrong media and invalid keys", async () => {
  const { save } = repository();
  for (const [req, status] of [
    [request('{"consent":false,' + JSON.stringify(alert).slice(1)), 400], [request("{"), 400], [request("é".repeat(17000)), 413], [request(alert, { origin: "null" }), 403],
    [request(alert, { "content-type": "text/plain" }), 415], [request(alert, { "idempotency-key": "x" }), 422],
  ] as const) expect((await submitLead(req, save)).status).toBe(status);
  expect(save).not.toHaveBeenCalled();
});

test("normalized retries converge, changed inputs conflict, separate inquiries work", async () => {
  const { save, records } = repository();
  for (const value of [inquiry, { ...inquiry, company: "Team" }])
    expect((await submitLead(request(value), save)).status).toBe(200);
  expect(records).toHaveLength(1);
  expect((await submitLead(request({ ...inquiry, role: "Other" }), save)).status).toBe(409);
  expect((await submitLead(request(inquiry, { "idempotency-key": crypto.randomUUID() }), save)).status).toBe(200);
  expect(records).toHaveLength(2);
});

test("duplicate active alerts receive identical private responses", async () => {
  const { save, records } = repository();
  for (const email of [alert.email, "test@example.org"]) {
    const response = await submitLead(request({ ...alert, email }, { "idempotency-key": crypto.randomUUID() }), save);
    expect(await response.json()).toEqual({ code: "accepted" });
  }
  expect(records).toHaveLength(1);
});

test("database exceptions and unavailable adapters fail closed", async () => {
  const fail = () => { throw new Error(inquiry.email); };
  for (const save of [fail, createDatabase(fail).captureLead]) {
    const response = await submitLead(request(alert), save);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "database_unavailable" });
  }
});

test("production cannot enable writes even with a test authorization header", async () => {
  try {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LEAD_TEST_TOKEN", "a".repeat(64));
    const response = await POST(request(alert, { authorization: "Bearer " + "a".repeat(64) }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "disabled" });
  } finally { vi.unstubAllEnvs(); }
});
test("SDK submits only to the lead RPC and rejects unexpected responses", async () => {
  try {
    vi.stubEnv("SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_" + "x".repeat(32));
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json("accepted"))
      .mockResolvedValueOnce(Response.json({ private: inquiry.email }));
    vi.stubGlobal("fetch", transport);
    const db = createDatabase();
    expect((await submitLead(request(alert), db.captureLead)).status).toBe(200);
    const [url, init] = transport.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe("/rest/v1/rpc/capture_lead");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body)).p_request).toBe(key);
    expect((await submitLead(request(alert), db.captureLead)).status).toBe(503);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

test("lossy JSON quantities cannot become eligible lead inputs", async () => {
  const { save } = repository();
  const raw = JSON.stringify(inquiry);
  for (const body of [
    raw.replace('"monthlyRequests":100000', '"monthlyRequests":100000.000000000001'),
    raw.replace('"batchEligible":0', '"batchEligible":1e-999'),
    raw.replace('"repeatedPrefix":0', '"repeatedPrefix":0.10000000000000001'),
  ]) {
    expect(body).not.toBe(raw);
    expect((await submitLead(request(body), save)).status).toBe(400);
  }
  expect(save).not.toHaveBeenCalled();
  const exact = raw.replace('"monthlyRequests":100000', '"monthlyRequests":1e5');
  expect((await submitLead(request(exact), save)).status).toBe(200);
});
