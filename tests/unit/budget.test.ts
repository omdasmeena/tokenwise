import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { costMicroUsd, reserveBudget, type Evidence } from "@/server/intake/budget";
import { handleIntake } from "@/server/intake/handler";
import { generation, promptVersion } from "@/server/intake/prompt";
import type { database } from "@/server/db";
import type { Provider } from "@/server/intake/gemini";

vi.mock("server-only", () => ({}));
const tariff: Evidence["tariff"] = {
  model: "gemini-fixture", revision: "fixture-001", mode: "standard-text", prompt: promptVersion, validUntil: "2099-01-01T00:00:00Z",
  inputPerMillion: 100000, outputPerMillion: 400000, input: 4096, output: 2048, thinking: 512,
};
const evidence = { tariff, covers: () => true };
const input = { requestId: crypto.randomUUID(), model: tariff.model, body: generation("test") };
const ledger = vi.fn<typeof database.budget>();
const provider = vi.fn<Provider>();
const valid = { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 5, totalTokenCount: 125 };
const request = () => new Request("https://app.example.org/api/intake", { method: "POST",
  headers: { "content-type": "application/json" }, body: JSON.stringify({ description: "test" }) });
const controls = { rateLimit: async () => true, reserve: (data: typeof input) => reserveBudget(data, ledger, evidence) };
beforeEach(() => {
  vi.stubEnv("AI_INTAKE_ENABLED", "true");
  vi.stubEnv("GEMINI_API_KEY", "dummy");
  vi.stubEnv("GEMINI_INTAKE_MODEL", tariff.model);
  ledger.mockReset().mockImplementation(async ({ p_action }) => ({
    code: { reserve: "reserved", dispatch: "dispatched", settle: "settled", violation: "stopped", release: "released" }[p_action],
  }));
  provider.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("single integer ceiling includes potential thinking and exact boundary", () => {
  expect(costMicroUsd(tariff, 4096, 2560)).toBe(1434);
  expect(costMicroUsd(tariff, 1, 1)).toBe(1);
  expect(costMicroUsd(tariff, 100, 25)).toBe(20);
  expect(costMicroUsd(tariff, 50000000, 0)).toBe(5000000);
  expect(costMicroUsd(tariff, 50000001, 0)).toBe(5000001);
});
test.each([{ validUntil: "2000-01-01T00:00:00Z" }, { model: "gemini-other" }, { inputPerMillion: 0 }, { outputPerMillion: -1 },
  { output: 2047 }, { input: 4097 }, { thinking: -1 }])("invalid evidence %# fails before RPC", async patch => {
  await expect(reserveBudget(input, ledger, { ...evidence, tariff: { ...tariff, ...patch } })).rejects.toThrow();
  expect(ledger).not.toHaveBeenCalled();
});
test("no model approval or full prompt proof means no reservation", async () => {
  await expect(reserveBudget(input, ledger)).rejects.toThrow();
  await expect(reserveBudget(input, ledger, { tariff, covers: body => !body.systemInstruction })).rejects.toThrow();
  expect(ledger).not.toHaveBeenCalled();
});
test.each(["stopped", "duplicate", "exhausted", "unexpected"])("denied reservation %s never dispatches", async code => {
  ledger.mockResolvedValueOnce({ code, retry: 54321 });
  const res = await handleIntake(request(), controls, provider);
  expect(res.status).toBe(code === "exhausted" ? 429 : 503);
  if (code === "exhausted") expect(res.headers.get("retry-after")).toBe("54321");
  expect(provider).not.toHaveBeenCalled();
});
test("rollover release prevents dispatch and cancelled requests release only before dispatch", async () => {
  ledger.mockResolvedValueOnce({ code: "reserved" }).mockResolvedValueOnce({ code: "released" });
  expect((await handleIntake(request(), controls, provider)).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
  const reservation = await reserveBudget(input, ledger, evidence);
  await expect(reservation.dispatch(AbortSignal.abort())).rejects.toThrow();
  expect(ledger.mock.calls.at(-1)?.[0].p_action).toBe("release");
});
test("successful provider usage settles once and only after atomic dispatch", async () => {
  const fetchMock = vi.fn(async () => Response.json({
    modelVersion: tariff.revision, usageMetadata: valid,
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ workloads: [{
      name: null, provider: null, model: null, task: null, quality: null, monthlyRequests: null,
      inputTokens: null, outputTokens: null, batchEligible: null, repeatedPrefix: null, inferred: [],
    }] }) }] } }],
  }));
  vi.stubGlobal("fetch", fetchMock);
  const res = await handleIntake(request(), controls);
  expect(res.status).toBe(200);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(ledger.mock.calls.map(([a]) => [a.p_action, a.p_amount])).toEqual([
    ["reserve", 1434], ["dispatch", null], ["settle", 20],
  ]);
  expect(ledger.mock.invocationCallOrder[1]).toBeLessThan(fetchMock.mock.invocationCallOrder[0]);
});
test.each([undefined, {}, { ...valid, totalTokenCount: 126 }, { ...valid, cachedContentTokenCount: 12 },
  { ...valid, thoughtsTokenCount: undefined }])("uncertain usage %# retains full charge", async raw => {
  const reservation = await reserveBudget(input, ledger, evidence);
  await reservation.dispatch(new AbortController().signal);
  reservation.observe(raw, tariff.revision);
  await reservation.settle(true);
  expect(ledger.mock.calls.at(-1)?.[0]).toMatchObject({ p_action: "settle", p_amount: null });
});
test("ambiguous timeout never retries or releases", async () => {
  provider.mockRejectedValue(new DOMException("timeout", "TimeoutError"));
  expect((await handleIntake(request(), controls, provider)).status).toBe(502);
  expect(provider).toHaveBeenCalledTimes(1);
  expect(ledger.mock.calls.at(-1)?.[0]).toMatchObject({ p_action: "settle", p_amount: null });
});
test("an overrun with no response revision still stops admission without inventing a tariff", async () => {
  const transport = vi.fn(async () => Response.json({
    usageMetadata: { promptTokenCount: 9000, candidatesTokenCount: 1, totalTokenCount: 9001 },
    candidates: [],
  }));
  vi.stubGlobal("fetch", transport);
  const response = await handleIntake(request(), controls);
  expect(response.status).toBe(503);
  expect(ledger.mock.calls.at(-1)?.[0]).toMatchObject({ p_action: "violation", p_amount: null });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("overrun persists full observed charge and requests a global stop", async () => {
  const reservation = await reserveBudget(input, ledger, evidence);
  await reservation.dispatch(new AbortController().signal);
  reservation.observe({ ...valid, promptTokenCount: 20000, totalTokenCount: 20025 }, tariff.revision);
  await expect(reservation.settle(true)).rejects.toThrow();
  expect(ledger.mock.calls.at(-1)?.[0]).toMatchObject({ p_action: "violation", p_amount: 2010 });
});

test("ambiguous settlement can replay without another dispatch or refund", async () => {
  const reservation = await reserveBudget(input, ledger, evidence);
  await reservation.dispatch(new AbortController().signal);
  ledger.mockRejectedValueOnce(new Error("connection lost")).mockResolvedValueOnce({ code: "replayed" });
  await expect(reservation.settle(false)).rejects.toThrow();
  await reservation.settle(false);
  expect(ledger.mock.calls.map(([a]) => a.p_action)).toEqual(["reserve", "dispatch", "settle", "settle"]);
  expect(ledger.mock.calls.slice(2).every(([a]) => a.p_amount === null)).toBe(true);
});

test("evidence expiring during dispatch retains the full reservation without inference", async () => {
  const deadline = Date.parse(tariff.validUntil);
  const now = vi.spyOn(Date, "now").mockReturnValue(deadline - 1);
  try {
    ledger.mockResolvedValueOnce({ code: "reserved" }).mockImplementationOnce(async () => {
      now.mockReturnValue(deadline);
      return { code: "dispatched" };
    });
    expect((await handleIntake(request(), controls, provider)).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
    expect(ledger.mock.calls.map(([a]) => [a.p_action, a.p_amount])).toEqual([
      ["reserve", 1434], ["dispatch", null], ["settle", null],
    ]);
  } finally { now.mockRestore(); }
});
