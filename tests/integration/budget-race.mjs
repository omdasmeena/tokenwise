// Run only with a disposable tool directory. Creates its own fresh loopback
// cluster, never uses DATABASE_URL, and leaves the stopped cluster for inspection.
import { reportRace } from "./report-race.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const tools = resolve(process.argv[2]);
const { Pool } = createRequire(join(tools, "package.json"))("pg");
const bin = resolve(process.argv[3]);
const root = mkdtempSync(join(tmpdir(), "tokenwise-race-"));
const data = join(root, "data");
const pw = join(root, "pw");
const password = randomUUID();
const port = 48527;
function run(command, args) {
  execFileSync(join(bin, command + (process.platform === "win32" ? ".exe" : "")), args,
    { windowsHide: true, timeout: 60000, stdio: ["ignore", "ignore", "inherit"] });
}

writeFileSync(pw, password + "\n", { mode: 0o600 });
try {
  run("initdb", ["-D", data, "-U", "postgres", "-A", "scram-sha-256", "--pwfile=" + pw, "-E", "UTF8", "--locale=C"]);
} finally { unlinkSync(pw); }

run("pg_ctl", ["start", "-D", data, "-l", join(root, "log"), "-o", "-h 127.0.0.1 -p " + port, "-w"]);
const pool = new Pool({ user: "postgres", database: "postgres", host: "127.0.0.1", port, password, max: 16 });
try {
  await pool.query("create role anon; create role authenticated; create role service_role bypassrls;" +
    " alter default privileges grant all on tables to anon, authenticated, service_role;");
  for (const dir of ["supabase/migrations", "tests/integration"]) {
    for (const file of readdirSync(dir).filter(f => f.endsWith(".sql")).sort())
      await pool.query(readFileSync(join(dir, file), "utf8"));
  }
  async function operation(id, action, amount = null) {
    const { rows } = await pool.query("select public.intake_budget($1,$2,$3)->>'code' as code", [id, action, amount]);
    return rows[0].code;
  }
  const ids = Array.from({ length: 16 }, () => randomUUID());
  const clients = await Promise.all(ids.map(() => pool.connect()));
  try {
    assert.equal(new Set(clients.map(c => c.processID)).size, 16);
  } finally { clients.forEach(c => c.release()); }

  await reportRace(pool);
  const race = fn => Promise.all(ids.map(fn));
  const first = await race(id => operation(id, "reserve", 500000));
  assert.equal(first.filter(x => x === "reserved").length, 10);
  assert.equal(first.filter(x => x === "exhausted").length, 6);
  const winner = ids[first.indexOf("reserved")];
  const dispatch = await race(() => operation(winner, "dispatch"));
  assert.equal(dispatch.filter(x => x === "dispatched").length, 1);
  const settlement = await race(() => operation(winner, "settle", 1));
  assert.equal(settlement.filter(x => x === "settled").length, 1);
  assert.equal(settlement.filter(x => x === "replayed").length, 15);
  const extra = randomUUID();
  const duplicate = await race(() => operation(extra, "reserve", 499999));
  assert.equal(duplicate.filter(x => x === "reserved").length, 1);
  assert.equal(duplicate.filter(x => x === "duplicate").length, 15);
  assert.equal(await operation(randomUUID(), "reserve", 1), "exhausted");
  assert.equal(await operation(extra, "dispatch"), "dispatched");
  assert.equal(await operation(extra, "settle", 500000), "stopped");
  assert.equal(await operation(randomUUID(), "reserve", 1), "stopped");
  const pending = ids[first.lastIndexOf("reserved")];
  assert.equal(await operation(pending, "dispatch"), "released");
  console.log("16 connections passed reservation, dispatch, reconciliation and shutdown races.");
} finally {
  await pool.end();
  run("pg_ctl", ["stop", "-D", data, "-m", "fast", "-w"]);
  console.log("Stopped disposable cluster", root);
}
