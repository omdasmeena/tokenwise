import { afterEach, expect, test, vi } from "vitest";
import { astra, cacheRow, date, deepseek } from "../fixtures/workloads";
import { prices, snapshot, cachePolicies } from "@/domain/catalog/prices";
import type { Band } from "@/domain/catalog/types";

// Dynamic imports below see test-local replacements only. The original
// catalog objects and the evidence matrix are never edited.
afterEach(() => {
  vi.doUnmock("@/domain/catalog/prices");
  vi.doUnmock("@/domain/catalog/models");
  vi.resetModules();
});

async function synthetic(overrides: { band?: Partial<Band>; metadata?: object; policy?: object } = {}) {
  vi.resetModules();
  const tariff = prices[astra.model];
  const bands = tariff.bands.map(b => b.mode === "standard" ? { ...b, ...overrides.band } : b);
  vi.doMock("@/domain/catalog/prices", async original => ({
    ...await original<typeof import("@/domain/catalog/prices")>(),
    snapshot: { ...snapshot, ...overrides.metadata },
    prices: { ...prices, [astra.model]: { ...tariff, bands } },
    cachePolicies: { ...cachePolicies, OpenAI: { ...cachePolicies.OpenAI, ...overrides.policy },
      Groq: { ...cachePolicies.Groq, minimum: 1024 } },
  }));
  return import("@/domain/cost/baseline");
}

test("active periods include effectiveFrom and exclude effectiveUntil", async () => {
  const { calculateBaseline } = await synthetic({
    band: { effectiveFrom: "2026-12-16", effectiveUntil: "2026-12-17" },
  });
  expect(calculateBaseline([astra], date).status).toBe("unavailable");
  expect(calculateBaseline([astra], "2026-12-16").status).toBe("complete");
  expect(calculateBaseline([astra], "2026-12-17").status).toBe("unavailable");
});

test.each([{ currency: "EUR" }, { unit: "tokens" }])("rejects unsupported snapshot %j", async metadata => {
  const { calculateBaseline } = await synthetic({ metadata });
  expect(calculateBaseline([astra], date)).toMatchObject({ status: "invalid", reason: "unsupported-units" });
});

test("an unverified tariff cannot become a zero-cost quote", async () => {
  const { calculateBaseline } = await synthetic({ band: { input: { status: "unverified" } } });
  expect(calculateBaseline([astra], date)).toMatchObject({
    status: "unavailable", total: null, subtotal: null, rows: [{ quote: { reason: "rate-unverified" } }],
  });
});

test("a missing peak tariff blocks the range rather than quoting off-peak as fixed", async () => {
  const tariff = prices[deepseek.model];
  vi.doMock("@/domain/catalog/prices", async original => ({
    ...await original<typeof import("@/domain/catalog/prices")>(),
    prices: { ...prices, [deepseek.model]: { ...tariff, bands: tariff.bands.filter(b => b.period !== "peak") } },
  }));
  const { calculateBaseline } = await import("@/domain/cost/baseline");
  expect(calculateBaseline([deepseek], date).status).toBe("unavailable");
});

test.each([{ write: "unverified" }, { storage: "unverified" }])("blocks cache policy %j", async policy => {
  await synthetic({ policy });
  const { priceGroup } = await import("@/domain/cost/price");
  expect(priceGroup(cacheRow, astra.model, date, BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "cache-unverified" });
});

test("Groq batch overrides caching even with a synthetic known prefix minimum", async () => {
  await synthetic();
  const { priceGroup } = await import("@/domain/cost/price");
  expect(priceGroup(cacheRow, "openai/gpt-oss-20b", date, BigInt(4), "batch", true))
    .toMatchObject({ ok: false, code: "cache-batch-conflict" });
});

test("a verified zero price has no defined savings percentage", async () => {
  const zero = { status: "published", usd: "0" } as const;
  await synthetic({ band: { input: zero, output: zero } });
  const { estimate } = await import("@/domain/cost/estimate");
  expect(estimate([astra], date)).toMatchObject({ total: {
    optimized: { peak: "0" }, savings: { peak: { percent: null } },
    commitment: { final: { peak: "0" }, totalSavings: { peak: { usd: "0", percent: null } } },
  } });
});

test("model-level cache exclusion overrides otherwise valid prices and prefix length", async () => {
  vi.resetModules();
  vi.doMock("@/domain/catalog/models", async original => {
    const catalog = await original<typeof import("@/domain/catalog/models")>();
    const model = catalog.models[astra.model];
    return { ...catalog, models: { ...catalog.models, [astra.model]: { ...model, cache: "unsupported" } } };
  });
  const { priceGroup } = await import("@/domain/cost/price");
  expect(priceGroup(cacheRow, astra.model, date, BigInt(4), "standard", false).ok).toBe(true);
  expect(priceGroup(cacheRow, astra.model, date, BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "cache-unverified" });
});

test("unverified batch rates exclude batch plans without disabling ordinary pricing", async () => {
  vi.resetModules();
  const tariff = prices[astra.model];
  const bands = tariff.bands.map(b => b.mode === "batch" ? { ...b, output: { status: "unverified" } } : b);
  vi.doMock("@/domain/catalog/prices", async original => ({
    ...await original<typeof import("@/domain/catalog/prices")>(),
    prices: { ...prices, [astra.model]: { ...tariff, bands } },
  }));
  const { priceGroup } = await import("@/domain/cost/price");
  expect(priceGroup(astra, astra.model, date, BigInt(4), "standard", false).ok).toBe(true);
  expect(priceGroup(astra, astra.model, date, BigInt(4), "batch", false))
    .toMatchObject({ ok: false, code: "rate-unverified" });
});

test("missing explicit write prices cannot silently become ordinary misses", async () => {
  await synthetic({ band: { writes: {} } });
  const { priceGroup } = await import("@/domain/cost/price");
  expect(priceGroup(cacheRow, astra.model, date, BigInt(4), "standard", true))
    .toMatchObject({ ok: false, code: "cache-unverified" });
});
