import { expect, test } from "vitest";
import { rank } from "@/domain/cost/rank";
import { astra, audit, priced, reviewed } from "../fixtures/workloads";

test("confirmed general chat selects Neon at xHigh while unconfirmed scope stays a trial", () => {
  expect(priced(astra, reviewed).selected).toMatchObject({
    status: "qualified", costs: { peak: "1200" }, strategies: ["replacement"],
    allocations: [{ id: "gemini-4-neon", assessment: { evidence: { setting: "xHigh" } } }],
  });
  const unconfirmed = priced(astra);
  expect(unconfirmed.selected.strategies).toEqual([]);
  expect(unconfirmed.trial).toMatchObject({ status: "conditional", costs: { peak: "1200" } });
});

test("the original remains priceable when its task has no replacement evidence", () => {
  const r = priced({ ...astra, task: "RAG / Q&A" });
  expect(r.selected.costs.peak).toBe("3200");
  expect(r.selected.strategies).toEqual([]);
  expect(r.trial).toBeNull();
  expect(r.exclusions).toContainEqual(expect.objectContaining({ code: "insufficient-evidence" }));
});

test("preview, opt-in and quality floor checks cannot be bypassed by trial discovery", () => {
  const { plans, exclusions } = audit({ ...astra, quality: "Must stay frontier" }, reviewed);
  for (const [id, code] of [
    ["claude-opus-5-5", "below-quality-floor"], ["Qwen/Qwen3.5-9B", "alternative-opt-in-required"],
    ["qwen/qwen3.8-27b", "preview"],
  ]) {
    expect(exclusions).toContainEqual(expect.objectContaining({ id, code }));
    expect(plans.some(p => p.allocations.some(a => a.id === id))).toBe(false);
  }
  expect(audit({ ...astra, allowAlternative: true }).exclusions)
    .toContainEqual(expect.objectContaining({ id: "Qwen/Qwen3.5-9B", code: "unknown-output-limit" }));
});

test("each candidate must fit its own context and output caps", () => {
  const id = "gemini-4-carbon";
  expect(audit({ ...astra, model: "gpt-6.1-terra", inputTokens: 1049000 }).exclusions)
    .toContainEqual(expect.objectContaining({ id, code: "context-overflow" }));
  expect(audit({ ...astra, outputTokens: 70000 }).exclusions)
    .toContainEqual(expect.objectContaining({ id, code: "output-overflow" }));
});

test("higher costs and equal costs do not displace the unchanged option", () => {
  const { plans } = audit({ ...astra, model: "gemini-4-neon", provider: "Google" }, reviewed);
  const { baseline, selected, qualified } = rank(plans);
  expect(plans.some(p => p.savings.peak.loss)).toBe(true);
  expect(selected).toBe(baseline);
  expect(qualified).toEqual([]);
  // Fable and Astra have identical standard prices in the short band.
  const same = audit(astra, reviewed).plans;
  const fable = same.find(p => !p.routing && p.allocations[0].id === "claude-fable-5-2");
  expect(fable?.costs.peak).toBe("3200");
  expect(rank(same).qualified).not.toContain(fable);
});
