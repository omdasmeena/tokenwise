import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createDatabase } from "@/server/db";
import { databaseConfig } from "@/server/env";
import { privateSnapshot, publicSnapshotV1 } from "@/server/reports/snapshot";
import { POST } from "@/app/api/intake/route";
import { astra, date, report } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
const origin = "https://abcdefghijklmnopqrst.supabase.co";
const secret = "sb_secret_" + "x".repeat(32);
const unavailable = { ok: false, code: "database_unavailable" };

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", origin);
  vi.stubEnv("SUPABASE_SECRET_KEY", secret);
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected network request"); }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("only hosted project origins and server secrets pass configuration validation", () => {
  expect(databaseConfig()).toEqual({ url: origin, key: secret });
  for (const [url, key] of [[undefined, secret], [origin, undefined], ["", secret], [origin, " "],
    ["http://abcdefghijklmnopqrst.supabase.co", secret], [origin + ".example.org", secret],
    [origin + "/path", secret], [origin + "?query", secret], [origin, "sb_publishable_" + "x".repeat(32)],
    [origin, "sb_secret_short"], [origin, secret + " value"]]) {
    vi.stubEnv("SUPABASE_URL", url);
    vi.stubEnv("SUPABASE_SECRET_KEY", key);
    expect(() => databaseConfig()).toThrow("Database configuration unavailable");
  }
  expect(fetch).not.toHaveBeenCalled();
});

test("SDK reads configuration lazily and probes only estimate IDs with no body", async () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", undefined);
  const db = createDatabase();
  expect(fetch).not.toHaveBeenCalled();
  expect(await db.checkConnection()).toEqual(unavailable);
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv("SUPABASE_SECRET_KEY", secret);
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 200 }));
  expect(await db.checkConnection()).toEqual({ ok: true });
  expect(fetch).toHaveBeenCalledOnce();
  const [target, init] = vi.mocked(fetch).mock.calls[0];
  const url = new URL(String(target));
  expect(url.origin + url.pathname).toBe(origin + "/rest/v1/estimates");
  expect(url.searchParams.get("select")).toBe("id");
  expect(url.searchParams.get("limit")).toBe("1");
  expect(init).toMatchObject({ method: "HEAD", redirect: "error", cache: "no-store" });
  expect(url.href).not.toContain(secret);
});

test("adapter creation and PostgREST failures expose no exception details", async () => {
  const factory = vi.fn(() => { throw new Error(secret); });
  const db = createDatabase(factory);
  expect(factory).not.toHaveBeenCalled();
  expect(await db.checkConnection()).toEqual(unavailable);
  expect(factory).toHaveBeenCalledOnce();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ message: secret }, { status: 403 }))
    .mockRejectedValueOnce(new Error("private network details"));
  const sdk = createDatabase();
  expect(await sdk.checkConnection()).toEqual(unavailable);
  expect(await sdk.checkConnection()).toEqual(unavailable);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("manual estimation and private snapshot construction require no database or network", () => {
  vi.stubEnv("SUPABASE_URL", undefined);
  vi.stubEnv("SUPABASE_SECRET_KEY", undefined);
  const tiny = { ...astra, name: "Internal account", monthlyRequests: 1, inputTokens: 1, outputTokens: 0 };
  const saved = privateSnapshot([tiny], date);
  expect(saved.result_json).toEqual(report([tiny]));
  expect(saved.result_json.total?.commitment.final.peak).toBe("0.0000064");
  expect(JSON.parse(JSON.stringify(saved))).toEqual(saved);
  expect(saved.rows_json[0].name).toBe("Internal account");
  expect(() => privateSnapshot([{ ...tiny, price: 99 }], date)).toThrow();
  expect(() => privateSnapshot([tiny], date, { "workload-2": { task: "Chat" } })).toThrow();
  expect(() => privateSnapshot([tiny], date, { [tiny.id]: { task: "Chat", easyPercent: 101 } })).toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

test("public allowlist rejects private fields, free-text identities and floating money at every level", () => {
  const saved = privateSnapshot([astra], date);
  const amounts = { offPeak: "3200", peak: "3200" };
  const zero = { offPeak: "0", peak: "0" };
  const savings = { monthly: zero, annual: zero };
  const current = { provider: astra.provider, model: astra.model };
  const row = { current, proposed: [current], monthlyRequests: 100000, inputTokens: 1500,
    outputTokens: 500, monthlyInputTokens: "150000000", monthlyOutputTokens: "50000000", easyPercent: null, savings };
  const snapshot = { version: 1, catalogVersion: saved.catalog_version, engineVersion: saved.engine_version,
    evaluationDate: date, workloads: [row], totals: { priced: 1, baseline: amounts, optimized: amounts,
      withCommitment: { offPeak: "2560", peak: "2560" }, savings,
      deltas: { replacement: zero, routing: zero, caching: zero, batch: zero, commitment: { offPeak: "640", peak: "640" } } } };
  expect(publicSnapshotV1.parse(snapshot)).toEqual(snapshot);
  expect(publicSnapshotV1.safeParse(saved).success).toBe(false);
  for (const patch of [{ email: "x@example.test" }, { company: "private" }, { owner_digest: "secret" },
    { description: "raw" }, { version: 2 }, { engineVersion: "contact@example.test" },
    { totals: { ...snapshot.totals, baseline: { ...amounts, peak: 3200 } } },
    ...[{ name: "Internal" }, { id: "workload-1" }, { current: { ...current, model: "secret" } },
      { proposed: [{ ...current, company: "secret" }] }, { monthlyInputTokens: "private" }]
      .map(extra => ({ workloads: [{ ...row, ...extra }] }))])
    expect(publicSnapshotV1.safeParse({ ...snapshot, ...patch }).success).toBe(false);
});

test("valid database configuration cannot authorize AI dispatch", async () => {
  vi.stubEnv("AI_INTAKE_ENABLED", "true");
  vi.stubEnv("GEMINI_API_KEY", "dummy-intake-key");
  vi.stubEnv("GEMINI_INTAKE_MODEL", "gemini-test");
  const res = await POST(new Request("https://example.test/api/intake", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"description":"Support"}',
  }));
  expect(res.status).toBe(503);
  expect(await res.json()).toMatchObject({ error: { code: "safeguards_unavailable" } });
  expect(fetch).not.toHaveBeenCalled();
});
