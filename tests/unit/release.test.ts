import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { PublicReport } from "@/components/results/PublicReport";
import { dashboard, usd } from "@/lib/dashboard";
import { displayUsd } from "@/domain/cost/money";
import { verifyLead } from "@/server/leads/verify";
import { reportEmail } from "@/server/email/template";
import { handleReport } from "@/server/reports/handler";
import { checkedPreview, digest, project } from "@/server/reports/projection";
import { privateSnapshot } from "@/server/reports/snapshot";
import { socialMetadata, socialSummary } from "@/server/reports/social";
import { astra, date, deepseek, mistral, reviewed } from "../fixtures/workloads";

vi.mock("server-only", () => ({}));
const origin = "https://reports.example.org";
const slug = "a".repeat(64);
const rows = [astra];
const reviews = { [astra.id]: reviewed };
const request = (body: object, method = "POST", key = crypto.randomUUID()) =>
  new Request(origin + "/api/reports", { method, headers: { origin, "content-type": "application/json",
    "idempotency-key": key }, body: JSON.stringify(body) });

test.each([rows, [astra, deepseek], [deepseek, mistral]].map(workloads => ({ workloads })))(
  "dashboard, persisted preview, HTML, social and email scenarios agree %#", ({ workloads }) => {
    const saved = privateSnapshot(workloads, date, workloads.includes(astra) ? reviews : {});
    const preview = project(saved)!;
    const { view, hash } = checkedPreview(JSON.parse(JSON.stringify(preview.view)));
    expect(hash).toBe(preview.hash);
    const html = renderToStaticMarkup(createElement(PublicReport, { view }));
    const mail = reportEmail(origin, slug, view);
    const card = socialSummary(view);
    for (const [index, period] of (["offPeak", "peak"] as const).entries()) {
      const d = dashboard(saved.result_json, period)!;
      expect([d.baseline, d.optimized, d.qualified.amount, d.final, d.extra.amount]).toEqual([
        view.totals.baseline[period], view.totals.optimized[period], view.totals.savings.monthly[period],
        view.totals.withCommitment[period], view.totals.deltas.commitment[period],
      ]);
      for (const value of [d.baseline, d.optimized, d.qualified.amount, d.final])
        for (const version of [html, mail.text, mail.html]) expect(version).toContain(usd(value));
      expect(card.scenarios[index] ?? card.scenarios[0]).toMatchObject({
        baseline: displayUsd(d.baseline), optimized: displayUsd(d.optimized),
        saved: displayUsd(d.qualified.amount), extra: displayUsd(d.extra.amount),
      });
    }
  });

test("lead snapshot and publication have the same complete spending bounds", () => {
  const lead = verifyLead({ workloads: rows, reviews, email: "reader@example.org",
    purpose: "meterline", consent: "meterline" }, crypto.randomUUID(), date);
  const saved = privateSnapshot(rows, date, reviews);
  expect(JSON.parse(lead.p_snapshot)).toEqual(saved);
  expect(project(saved)!.view.totals.baseline).toEqual(saved.result_json.total!.baseline);
  expect(project(privateSnapshot([mistral], date))).toBeNull();
});

test("independent requests use only the saved capability after private state is gone", async () => {
  const estimateId = crypto.randomUUID();
  const owner = { estimateId, ownerToken: "d".repeat(64) };
  const view = project(privateSnapshot(rows, date, reviews))!;
  const data = { ...owner, shareConsent: true, previewDigest: view.hash };
  const key = crypto.randomUUID();
  const published = { code: "published", slug, created: false, lead: null, managed: true };
  const publish = vi.fn().mockResolvedValueOnce({ ...published, created: true }).mockResolvedValue(published);
  const store = { saveEstimate: vi.fn(), publish, revoke: vi.fn() };
  const run = () => handleReport(request(data, "POST", key), "publish", store, origin);
  const first = await run();
  expect(first.headers.get("cache-control")).toContain("no-store");
  const { url, managementCode } = await first.json();
  const secret = managementCode.split(".")[2];
  expect(secret).toMatch(/^[a-f0-9]{64}$/);
  expect(secret).not.toBe(owner.ownerToken);
  expect(await (await run()).json()).toMatchObject({ managementCode, url });
  const persisted = publish.mock.calls[0][0].p_revocation;
  expect(persisted).toBe(digest(secret));
  const exposed = JSON.stringify([url, publish.mock.calls, view, socialMetadata(slug, true),
    reportEmail(origin, slug, view.view)]);
  for (const value of [secret, owner.ownerToken]) expect(exposed).not.toContain(value);

  const fresh = { ...store, revokeByCode: vi.fn(async ({ p_slug, p_revocation }) =>
    ({ code: p_slug === slug && p_revocation === persisted ? "revoked" : "unauthorized" })) };
  const revoke = (code: string) => handleReport(request({ managementCode: code }, "DELETE"), "revoke", fresh, origin);
  expect((await revoke("bad")).status).toBe(422);
  expect((await revoke(managementCode.replace(slug, "b".repeat(64)))).status).toBe(404);
  expect((await revoke(managementCode.replace(secret, owner.ownerToken))).status).toBe(404);
  for (let i = 0; i < 2; i++) expect((await revoke(managementCode)).status).toBe(200);
  expect(store.revoke).not.toHaveBeenCalled();
  publish.mockResolvedValueOnce({ ...published, managed: false });
  expect(await (await run()).json()).not.toHaveProperty("managementCode");
});
