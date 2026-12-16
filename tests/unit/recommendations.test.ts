import { expect, test } from "vitest";
import { astra, audit, deepseek, mistral, priced, report, reviewed } from "../fixtures/workloads";
import { rank } from "@/domain/cost/rank";
import { delta } from "@/domain/cost/attribute";
import { addUsd } from "@/domain/cost/money";
import { currentResult, dashboard } from "@/lib/dashboard";

const ids = (rows: ReturnType<typeof rank>["recommendations"]) => rows.map(p => p.allocations[0].id);
const confirmed = { [astra.id]: reviewed };

test("cap four passing models at three with stable ID ties regardless of discovery order", () => {
  const { plans } = audit({ ...astra, inputTokens: 300000 }, reviewed);
  const forward = rank(plans);
  expect(forward.qualified.length).toBeGreaterThan(3);
  expect(ids(forward.recommendations)).toEqual(["gemini-4-neon", "claude-opus-5-5", "gemini-4-carbon"]);
  expect(forward.recommendations[1].costs).toEqual(forward.recommendations[2].costs);
  expect(rank([...plans].reverse()).recommendations).toEqual(forward.recommendations);
});

test("duplicate assignments and dominated routes cannot occupy extra slots", () => {
  const { plans } = audit(astra, reviewed);
  const { qualified, recommendations } = rank(plans);
  const duplicate = { ...qualified[0], key: qualified[0].key + ":variant" };
  expect(rank([...plans, duplicate, qualified[0]]).recommendations).toEqual(recommendations);
  expect(recommendations.every(p => !p.routing && p.status === "qualified")).toBe(true);
});

test("quality floor removes Standard alternatives without adding a trial to fill the gap", () => {
  const strict = priced({ ...astra, quality: "Must stay frontier" }, reviewed);
  expect(ids(strict.recommendations)).toEqual(["gemini-4-neon", "gemini-4-carbon"]);
  for (const plan of strict.recommendations)
    expect(plan.allocations[0].assessment.evidence.grade).toBe("Frontier");
  expect(strict.trial).toBeNull();
});

test("no replacement recommendation when eligibility or evidence is missing", () => {
  const unreviewed = priced(astra);
  expect(unreviewed.recommendations).toEqual([]);
  expect(unreviewed.trial?.status).toBe("conditional");
  expect(unreviewed.selected.strategies).toEqual([]);
  const rag = priced({ ...astra, task: "RAG / Q&A" });
  expect(rag.recommendations).toEqual([]);
  expect(rag.trial).toBeNull();
});

test("matched pricing excludes equal and more expensive periods and favors lower worst cost", () => {
  const { baseline, qualified } = rank(audit(astra, reviewed).plans);
  const [low, high, other] = qualified;
  function withCosts(plan: typeof low, offPeak: `${number}`, peak: `${number}`) {
    const costs = { offPeak, peak };
    return { ...plan, costs, savings: delta(baseline.costs, costs) };
  }
  const safe = withCosts(high, "1200", "1400");
  const mixed = withCosts(low, "100", "1400.0000001");
  for (const peak of ["3200", "3200.000001"] as const) {
    const result = rank([baseline, mixed, safe, withCosts(other, "1", peak)]);
    expect(ids(result.recommendations)).toEqual(["claude-opus-5-5", "gemini-4-neon"]);
    expect(result.recommendations[0].savings).toMatchObject({ offPeak: { usd: "2000" }, peak: { usd: "1800" } });
  }
  const zero = withCosts(baseline, "0", "0");
  expect(rank([zero, withCosts(low, "0", "0")]).recommendations).toEqual([]);
});

test("recommendations retain exact sub-cent savings and large decimal amounts", () => {
  const tiny = priced({ ...astra, monthlyRequests: 1, inputTokens: 1, outputTokens: 0 }, reviewed);
  expect(tiny.recommendations.map(p => p.savings.peak.usd)).toEqual(["0.000005", "0.000004", "0.000004"]);
  const huge = priced({ ...astra, monthlyRequests: Number.MAX_SAFE_INTEGER }, reviewed);
  expect(huge.recommendations[0].savings.peak.amount).toBe("180143985094819.82");
  expect(JSON.parse(JSON.stringify(huge.recommendations))).toEqual(huge.recommendations);
});

test("only the selected plan reconciles to the dashboard before one residual discount", () => {
  const result = report([astra], confirmed);
  const data = dashboard(result, "peak");
  const first = result.results[0];
  if (!data || first.status !== "priced") throw new Error("Missing estimate");
  const winning = first.recommendations[0];
  expect(winning.key).toBe(first.selected.key);
  expect(winning.costs.peak).toBe("1200");
  expect(winning.savings.peak.amount).toBe("2000");
  expect(data).toMatchObject({ baseline: "3200", optimized: "1200", extra: { amount: "240" },
    final: "960", saved: { amount: "2240" } });
  expect(addUsd(winning.savings.peak.amount, data.extra.amount)).toBe(data.saved.amount);
});

test("batch alternatives and combined trials remain independent of model savings", () => {
  const row = priced({ ...astra, batchEligible: 100 }, reviewed);
  expect(row.standalone.find(s => s.stage === "batch")?.costs.peak).toBe("1600");
  expect(row.trial?.strategies).toEqual(["replacement", "batch"]);
  expect(row.recommendations[0].savings.peak.usd).toBe("2000");
  expect(row.recommendations.some(p => p.key === row.trial?.key)).toBe(false);
  const same = priced({ ...astra, batchEligible: 100 }, { task: "Chat", batchWindow: true });
  expect(same.recommendations).toEqual([]);
  expect(same.selected.strategies).toEqual(["batch"]);
});

test("row-specific alternatives exclude unavailable workloads and disappear with a changed snapshot", () => {
  const rows = [astra, deepseek, mistral];
  const result = report(rows, confirmed);
  expect(result.subtotal?.priced).toBe(2);
  expect(result.results.map(r => r.status === "priced" ? r.recommendations.length : null)).toEqual([3, 0, null]);
  expect(result.results[2]).not.toHaveProperty("recommendations");
  expect(report([mistral]).results[0]).not.toHaveProperty("recommendations");
  const snapshot = { rows, report: result };
  expect(currentResult(snapshot, rows)).toBe(snapshot);
  expect(currentResult(snapshot, rows.slice(1))).toBeNull();
});
