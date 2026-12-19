// Run against a local production build on port 38128. No remote browser traffic.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.argv[2], "package.json"))("playwright-core");
const browser = await chromium.launch({ executablePath: resolve(process.argv[3]), headless: true });
const origin = "http://127.0.0.1:38128";
const hex = () => randomBytes(32).toString("hex");
const slug = hex();
const code = "tw1." + slug + "." + hex();
const link = origin + "/r/" + slug;
let expired = false;
let revocations = 0;

async function session() {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 }, serviceWorkers: "block" });
  await context.addInitScript(() => {
    localStorage.setItem("tokenwise.workloads", JSON.stringify({ version: 1, rows: [{
      id: "workload-1", name: "", provider: "OpenAI", model: "gpt-6.3-astra", allowAlternative: false,
      monthlyRequests: "100000", inputTokens: "1500", outputTokens: "500", task: "Chat",
      quality: "Good enough is fine", repeatedPrefix: "0", batchEligible: "0",
    }] }));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copied = value; } } });
  });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return request.method() === "GET" ? route.continue() : route.abort();
    if (!expired && url.pathname === "/api/estimates" && request.method() === "POST") {
      const amount = value => ({ offPeak: value, peak: value });
      const zero = amount("0");
      const savings = { monthly: zero, annual: zero };
      const preview = { version: 1, evaluationDate: "2026-12-15", catalogVersion: "fixture", engineVersion: "fixture",
        workloads: [{ current: { provider: "OpenAI", model: "gpt-6.3-astra" }, proposed: [], easyPercent: null,
          monthlyRequests: 100000, inputTokens: 1500, outputTokens: 500, savings }],
        totals: { baseline: amount("3200"), optimized: amount("3200"), withCommitment: amount("2560"),
          savings, priced: 1, deltas: { replacement: zero, routing: zero, caching: zero, batch: zero, commitment: amount("640") } } };
      return route.fulfill({ json: { code: "saved", estimateId: crypto.randomUUID(), ownerToken: hex(),
        previewDigest: hex(), preview } });
    }
    if (url.pathname !== "/api/reports" || url.search) return route.abort();
    const body = request.postDataJSON();
    if (!expired && request.method() === "POST" && body.shareConsent)
      return route.fulfill({ status: 201, json: { code: "published", url: link, managementCode: code } });
    if (expired && request.method() === "DELETE" && Object.keys(body).length === 1 && body.managementCode === code) {
      revocations++;
      return route.fulfill({ json: { code: "revoked" } });
    }
    return route.fulfill({ status: 404, json: { code: "unauthorized" } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin);
  await page.waitForFunction(() => !document.querySelector("#review")?.closest("fieldset")?.disabled);
  return page;
}

try {
  // Stand in for the original publication response. SQL and route tests cover issuance.
  const first = await session();
  const click = name => first.getByRole("button", { name, exact: true }).click();
  await click("Calculate baseline cost");
  await click("Save and preview");
  await first.locator("[name=shareConsent]").check();
  await click("Publish report");
  await click("Copy link");
  assert(await first.evaluate(() => window.copied) === link);
  await click("Copy private code");
  const retained = await first.evaluate(() => window.copied);
  assert(!JSON.stringify(await first.context().storageState()).includes(code.split(".")[2]));
  assert(retained === code);
  await first.context().close();
  expired = true;

  const fresh = await session();
  const form = fresh.locator("#manage-report");
  await form.locator("summary").press("Enter");
  const field = form.locator("input");
  const submit = form.getByRole("button", { name: "Revoke link permanently" });
  await field.fill(retained);
  fresh.once("dialog", dialog => dialog.dismiss());
  await submit.press("Enter");
  assert(await field.inputValue() === retained && await submit.evaluate(el => el === document.activeElement));
  fresh.on("dialog", dialog => dialog.accept());
  for (const value of [retained.replace(slug, hex()), retained, retained]) {
    await field.fill(value);
    const completed = fresh.waitForResponse(r => r.request().method() === "DELETE");
    await submit.click();
    await completed;
    if (value === retained) {
      await form.getByText(/Public link revoked/).waitFor();
      await fresh.waitForFunction(() => document.querySelector("#manage-report input").value === "");
    } else await form.getByText(/Check the private code/).waitFor();
  }
  assert.equal(revocations, 2);
  assert(!JSON.stringify(await fresh.context().storageState()).includes(code.split(".")[2]));
  assert(await fresh.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("Independent session, invalid code, repeat revocation and privacy checks passed.");
} finally {
  await browser.close();
}
