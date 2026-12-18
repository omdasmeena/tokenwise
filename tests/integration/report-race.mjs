import assert from "node:assert/strict";
import { createHash, randomUUID, randomBytes } from "node:crypto";

// Called only by the disposable cluster runner after the rollback fixtures.
export async function reportRace(pool) {
  const amount = n => ({ offPeak: String(n), peak: String(2 * n) });
  const totals = { priced: 1, baseline: amount(10), optimized: amount(5), withCommitment: amount(4) };
  const preview = JSON.stringify({ version: 1, catalogVersion: "test", engineVersion: "test",
    evaluationDate: "2026-12-15", totals, workloads: [{}] });
  const hash = createHash("sha256").update(preview).digest("hex");
  const snapshot = JSON.stringify({ snapshot_version: 1, catalog_version: "test", engine_version: "test",
    evaluation_date: "2026-12-15", rows_json: [{}], result_json: { status: "estimated", results: [{}],
      total: { ...totals, commitment: { final: totals.withCommitment } } } });
  const owner = randomBytes(32).toString("hex");
  const proof = randomBytes(32).toString("hex");
  async function rpc(sql, args) {
    const { rows } = await pool.query("select public." + sql + " as result", args);
    return rows[0].result;
  }
  const { id } = await rpc("save_estimate($1,$2,$3,$4,$5)", [randomUUID(), owner, hash, snapshot, preview]);
  const key = randomUUID();
  const publish = () => rpc("publish_managed_report($1,$2,$3,$4,true,$5,true,$6)",
    [id, owner, key, hash, "race@example.org", proof]);
  const race = fn => Promise.all(Array.from({ length: 16 }, (_, i) => fn(i)));
  const reports = await race(publish);
  const { slug, lead } = reports[0];
  assert.equal(reports.filter(r => r.created).length, 1);
  assert(reports.every(r => r.managed && r.slug === slug && r.lead === lead));
  const { rows } = await pool.query("select estimated_min_usd, estimated_max_usd from public.leads where report_slug=$1", [slug]);
  assert.deepEqual(rows, [{ estimated_min_usd: "10", estimated_max_usd: "20" }]);
  const claims = await race(() => rpc("claim_report_email($1)", [lead]));
  assert.equal(claims.filter(c => c.status === "claimed").length, 1);
  assert.equal(claims.filter(c => c.status === "sending").length, 15);
  const revoke = () => rpc("revoke_by_code($1,$2)", [slug, proof]);
  const results = await race(i => i % 2 ? revoke() : publish());
  assert(results.every((r, i) => i % 2 ? r.code === "revoked" :
    r.code === "gone" || (r.slug === slug && !r.created)));
  assert.equal((await publish()).code, "gone");
  assert.equal(await rpc("read_report($1)", [slug]), null);
  const dispatch = claims.find(c => c.status === "claimed").dispatch;
  assert.equal(await rpc("finish_report_email($1,'unknown',null)", [dispatch]), true);
  assert.equal((await rpc("claim_report_email($1)", [lead])).status, "unknown");
  console.log("16 connections passed publication, email claim, revocation and replay checks.");
}
