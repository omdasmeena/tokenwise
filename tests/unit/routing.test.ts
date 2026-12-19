import { expect, test } from "vitest";
import { models } from "@/domain/catalog/models";
import { rank } from "@/domain/cost/rank";
import { astra, audit, priced, reviewed } from "../fixtures/workloads";

const seven = { ...astra, monthlyRequests: 7 };

test.each([[40, "2", "5", "reviewed-default"], [70, "4", "3", "override"]] as const)(
  "reviewed %i%% split keeps fractional requests with the primary", (easyPercent, easy, primary, source) => {
    const { plans, routing } = audit(seven, { ...reviewed, easyPercent });
    expect(routing).toMatchObject({ percent: easyPercent, source });
    const routes = plans.filter(p => p.routing);
    expect(routes.length).toBeGreaterThan(0);
    // B12 now supports keeping Astra on the primary leg.
    expect(routes.some(p => p.allocations[0].id === astra.model)).toBe(true);
    for (const p of routes) {
      expect(p.allocations).toMatchObject([{ segment: "primary", requests: primary }, { segment: "easy", requests: easy }]);
      expect(p.allocations[1].id).not.toBe(astra.model);
    }
  });

test("unreviewed, disabled, stale and whole-model splits never create two legs", () => {
  for (const easyPercent of [undefined, 0, 100]) {
    const r = audit(seven, { ...reviewed, easyPercent });
    expect(r.plans.some(p => p.routing)).toBe(false);
    expect(r.plans.some(p => p.strategies.join() === "replacement")).toBe(true);
    expect(r.exclusions.some(e => e.code === "no-split")).toBe(false);
  }
  expect(audit(seven, { ...reviewed, task: "Summarization" }).routing).toBeNull();
});

test("a conditional leg makes the route conditional and cannot enter the selected result", () => {
  const row = { ...seven, batchEligible: 50 };
  const routes = audit(row, reviewed).plans.filter(p => p.routing &&
    p.allocations.some(a => a.assessment.status === "conditional"));
  expect(routes.length).toBeGreaterThan(0);
  expect(routes.every(p => p.status === "conditional")).toBe(true);
  expect(priced(row, reviewed).selected.status).toBe("qualified");
});

test("batch rounding can erase the easy destination's standard cost advantage", () => {
  const r = audit({ ...astra, monthlyRequests: 3, batchEligible: 50, inputTokens: 10000, repeatedPrefix: 75.4 }, reviewed);
  expect(r.exclusions).toContainEqual(expect.objectContaining({ id: "gemini-4-neon", code: "routing-cost" }));
});

test("search is bounded and ranking is independent of discovery order", () => {
  const row = { ...astra, task: "Code Generation" as const, inputTokens: 10000, repeatedPrefix: 75, batchEligible: 50 };
  const { plans } = audit(row, { ...reviewed, task: row.task });
  // Per primary, at most two easy evidence classes plus whole traffic,
  // each with at most six processing variants.
  expect(plans.length).toBeLessThanOrEqual(Object.keys(models).length * 3 * 6);
  expect(new Set(plans.map(p => p.key)).size).toBe(plans.length);
  const forward = rank(plans);
  const reverse = rank([...plans].reverse());
  expect(forward.conditional.length).toBeGreaterThan(1);
  expect(reverse.selected.key).toBe(forward.selected.key);
  expect(reverse.conditional.map(p => p.key)).toEqual(forward.conditional.map(p => p.key));
});
