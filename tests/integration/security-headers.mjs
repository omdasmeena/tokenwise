// Run against a local production build with all activation flags off.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const origin = "http://127.0.0.1:38134";
const missing = "/r/" + randomBytes(32).toString("hex");

async function check(path, status, method = "GET", headers = {}) {
  const response = await fetch(origin + path, {
    method, redirect: "error",
    headers: { "Content-Type": "application/json", ...headers },
    body: method === "GET" ? undefined : JSON.stringify(
      path === "/api/intake" ? { description: "Synthetic workload" } : {}),
  });
  const h = response.headers;
  assert.equal(response.status, status);
  assert.equal(h.get("x-frame-options"), "DENY");
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.equal(h.get("referrer-policy"), path === "/" ? "strict-origin-when-cross-origin" : "no-referrer");
  assert.match(h.get("permissions-policy"), /camera=\(\)/);
  const policy = h.get("content-security-policy");
  assert.ok(policy);
  assert.doesNotMatch(policy, /unsafe-eval/);
  for (const directive of ["frame-ancestors 'none'", "object-src 'none'", "connect-src 'self'", "script-src-attr 'none'"])
    assert.ok(policy.split("; ").includes(directive));
  if (path !== "/") assert.match(h.get("cache-control"), /no-store/);
  return response;
}

const home = await check("/", 200);
assert.match(await home.text(), /rel="canonical" href="https:\/\/tokenwise-6k71\.vercel\.app\/"/);
for (const route of ["reports", "estimates", "leads", "intake"]) {
  const reply = await (await check("/api/" + route, 503, "POST")).json();
  assert.equal(reply.error?.code ?? reply.code, route === "intake" ? "intake_disabled" : "disabled");
}
await check("/api/reports", 503, "DELETE");
await check("/api/intake", 403, "POST", { Origin: "https://untrusted.invalid" });
assert.match(await (await check(missing, 404)).text(), /noindex/);
assert.match((await check(missing + "/opengraph-image", 404)).headers.get("x-robots-tag"), /noindex/);
console.log("Homepage, disabled API and unavailable report header checks passed.");
