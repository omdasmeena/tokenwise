import { expect, test } from "vitest";
import { calculateBaseline } from "@/domain/cost/baseline";
import { astra, carbon, date, deepseek, mistral } from "../fixtures/workloads";

test("A and B price fixed workloads at their own tariffs", () => {
  expect(calculateBaseline([astra], date)).toMatchObject({
    status: "complete", total: { kind: "fixed", minUsd: "3200", maxUsd: "3200" },
    rows: [{ quote: { scenarios: [{ inputUsd: "1200", outputUsd: "2000" }] } }],
  });
  expect(calculateBaseline([astra, carbon], date)).toMatchObject({
    status: "complete", total: { minUsd: "19200", maxUsd: "19200" },
  });
});

test("C keeps both DeepSeek periods and D excludes only unpriced expenditure", () => {
  const rows = [astra, carbon, deepseek];
  const range = { kind: "range", minUsd: "19431", maxUsd: "19662" };
  expect(calculateBaseline(rows, date)).toMatchObject({ status: "complete", total: range, subtotal: null });
  expect(calculateBaseline([...rows, mistral], date)).toMatchObject({
    status: "partial", total: null, subtotal: range, priced: 3, unavailable: 1,
    requests: "800000", inputTokens: "2050000000", outputTokens: "650000000",
  });
});

test("invalid and entirely unavailable collections have different outcomes", () => {
  expect(calculateBaseline([astra, astra], date)).toMatchObject({ status: "invalid", reason: "invalid-workloads" });
  expect(calculateBaseline([mistral], date)).toMatchObject({ status: "unavailable", total: null, subtotal: null });
});

test("rejects malformed dates, blocks historical rates and labels projections", () => {
  for (const invalid of ["2026-02-30", "2100-02-29", " 2026-12-15", date + "T00:00:00Z", null, 42])
    expect(calculateBaseline([astra], invalid as string)).toMatchObject({ status: "invalid", reason: "invalid-date" });
  expect(calculateBaseline([astra], "2026-12-14")).toMatchObject({
    rows: [{ quote: { reason: "historical-pricing-unverified" } }],
  });
  expect(calculateBaseline([astra], "2028-02-29")).toMatchObject({ rows: [{ quote: { basis: "projection" } }] });
});

test("the first token beyond a threshold reprices the whole request", () => {
  const haiku = { ...astra, provider: "Anthropic", model: "claude-haiku-5-5" };
  for (const [row, size, expected] of [
    [astra, 272000, "2.176"], [astra, 272001, "4.352016"],
    [haiku, 100000, "0.01"], [haiku, 100001, "0.0500005"],
  ] as const) {
    const workload = { ...row, monthlyRequests: 1, inputTokens: size, outputTokens: 0 };
    expect(calculateBaseline([workload], date)).toMatchObject({ total: { minUsd: expected } });
  }
});

test("one empty token category costs zero without suppressing the other", () => {
  expect(calculateBaseline([{ ...astra, inputTokens: 0 }], date)).toMatchObject({ total: { minUsd: "2000" } });
  expect(calculateBaseline([{ ...astra, outputTokens: 0 }], date)).toMatchObject({ total: { minUsd: "1200" } });
});

test("twenty maximum request counts aggregate without Number rounding", () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    ...astra, id: "workload-" + (i + 1), monthlyRequests: Number.MAX_SAFE_INTEGER,
  }));
  expect(calculateBaseline(rows, date)).toMatchObject({
    requests: "180143985094819820", inputTokens: "270215977642229730000",
    outputTokens: "90071992547409910000", total: { minUsd: "5764607523034234.24" },
  });
});
