import { afterEach, expect, test, vi } from "vitest";
import { classifyFailure, retryTime } from "@/lib/intakeFailure";
import { beginIntake, deadlineMs, requestIntake } from "@/lib/intakeReview";
import { failure, IntakeError } from "@/server/intake/errors";
import { astra, report } from "../fixtures/workloads";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const send = (signal = new AbortController().signal) => requestIntake("Support", [], signal);

test("all API errors use local copy and the appropriate user action", async () => {
  const groups = {
    edit: ["invalid_json", "invalid_request", "request_too_large"],
    manual: ["intake_disabled", "missing_configuration", "safeguards_unavailable", "unsupported_media",
      "forbidden_origin", "budget_exhausted"],
    retry: ["request_timeout", "rate_limited", "provider_rate_limit", "provider_timeout", "provider_failure",
      "invalid_output", "internal_error"],
  } as const;
  for (const [action, codes] of Object.entries(groups)) {
    for (const code of codes) {
      const payload = await failure("test", new IntakeError(code)).json();
      payload.error.message = "secret provider stack trace";
      const result = classifyFailure(payload);
      expect(result.action, code).toBe(action);
      expect(result.message).not.toMatch(/secret|stack trace/);
    }
  }
});

test("unknown codes including inherited keys and malformed fields fail safely", () => {
  for (const code of ["constructor", "unexpected_failure"]) {
    const result = classifyFailure({ requestId: "test", error: { code, message: "private", fields: [] } });
    expect(result.action).toBe("manual");
    expect(result.message).not.toContain("private");
  }
  expect(classifyFailure({ requestId: "x", error: { code: "invalid_request", fields: {}, message: "bad" } })
    .message).toMatch(/verified/);
});

test("non-JSON, invalid drafts and untrusted success envelopes never become review data", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response("<html>secret</html>"))
    .mockResolvedValueOnce(Response.json({ workloads: [], reviewRequired: true }))
    .mockResolvedValueOnce(Response.json({ requestId: "x", error: { code: "invalid_request", message: "secret", fields: [] } }));
  vi.stubGlobal("fetch", fetch);
  for (let i = 0; i < 3; i++) expect(await send()).toMatchObject({ action: "retry", message: expect.stringMatching(/verified/) });
});

test("Retry-After honors server seconds and dates without inventing a delay", () => {
  const now = Date.UTC(2026, 11, 16);
  expect(retryTime("60", now)).toBe(now + 60000);
  expect(retryTime(new Date(now + 30000).toUTCString(), now)).toBe(now + 30000);
  for (const value of [null, "", "-1", "0", "12.5", "1e3", "later", "9".repeat(50), new Date(now - 1000).toUTCString()])
    expect(retryTime(value, now)).toBeUndefined();
});

test("server throttling supplies a cooldown but daily exhaustion never offers retry", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockResolvedValueOnce(failure("id", new IntakeError("rate_limited")))
    .mockResolvedValueOnce(failure("id", new IntakeError("budget_exhausted")));
  vi.stubGlobal("fetch", fetch);
  expect(await send()).toMatchObject({ action: "retry", retryAt: Date.now() + 60000 });
  await vi.advanceTimersByTimeAsync(61000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await send()).toMatchObject({ action: "manual", message: expect.stringMatching(/allowance/) });
});

test("client deadline also covers a stalled response body and never retries", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(async () => new Response(new ReadableStream()));
  vi.stubGlobal("fetch", fetch);
  const pending = send();
  await vi.advanceTimersByTimeAsync(deadlineMs);
  expect(await pending).toMatchObject({ action: "retry", message: expect.stringMatching(/timed out/) });
  expect(fetch).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

test("a deliberate abort releases the request without a timeout or network fallback", async () => {
  const active = { current: null as AbortController | null };
  const first = beginIntake(active);
  if (!first) throw new Error("Expected a request");
  const fetch = vi.fn(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetch);
  const pending = send(first.signal);
  expect(beginIntake(active)).toBeNull();
  expect(active.current).toBe(first);
  first.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).toHaveBeenCalledOnce();
});

test("network failure leaves manual rows usable with no further network access", async () => {
  const fetch = vi.fn().mockRejectedValue(new Error("private provider details"));
  vi.stubGlobal("fetch", fetch);
  const rows = [structuredClone(astra)];
  expect(await send()).toMatchObject({ action: "retry", message: expect.stringMatching(/connection/i) });
  expect(report(rows).status).toBe("estimated");
  expect(rows).toEqual([astra]);
  expect(fetch).toHaveBeenCalledOnce();
});
