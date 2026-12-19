import { afterEach, expect, test, vi } from "vitest";
import config from "../../next.config";
import { metadata } from "@/app/page";

afterEach(() => vi.unstubAllEnvs());

test("homepage canonical is independent of runtime hosts and operator configuration", () => {
  expect(metadata.alternates?.canonical).toBe("https://tokenwise-6k71.vercel.app/");
});

test("production blocks framing, event handlers, external connections and powerful device APIs", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const rules = await config.headers!();
  const headers = new Headers();
  for (const { key, value } of rules.find(r => r.source === "/:path*")!.headers) headers.set(key, value);
  expect(headers.get("x-frame-options")).toBe("DENY");
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  for (const feature of ["geolocation", "camera", "microphone", "payment"])
    expect(headers.get("permissions-policy")).toContain(feature + "=()");
  const csp = headers.get("content-security-policy")!;
  expect(csp.split("; ")).toEqual(expect.arrayContaining([
    "default-src 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
    "connect-src 'self'", "form-action 'self'", "script-src-attr 'none'",
  ]));
  expect(csp).not.toMatch(/unsafe-eval|https?:|\*/);
});

test("report, image and API referrer overrides follow the general rule and preserve cache headers", async () => {
  const rules = await config.headers!();
  const general = rules.findIndex(r => r.source === "/:path*");
  expect(general).toBeGreaterThanOrEqual(0);
  for (const path of ["/r/:path*", "/api/:path*"]) {
    const index = rules.findIndex(r => r.source === path);
    expect(index).toBeGreaterThan(general);
    expect(rules[index].headers).toContainEqual({ key: "Referrer-Policy", value: "no-referrer" });
  }
  expect(rules.flatMap(r => r.headers).map(h => h.key.toLowerCase())).not.toContain("cache-control");
});
