import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { trustedOrigin } from "./env";
import { readJson } from "./intake/body";
import { IntakeError } from "./intake/errors";

export function normalizeIp(raw: string) {
  if (raw.includes("%") || !isIP(raw)) throw new Error("Identity unavailable");
  if (isIP(raw) === 4) return raw;
  const ip = new URL("http://[" + raw + "]").hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(ip);
  if (!mapped) return ip;
  return mapped.slice(1).flatMap(x => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]).join(".");
}

function platform() {
  return process.env.NODE_ENV === "production" && process.env.VERCEL === "1" &&
    process.env.VERCEL_ENV === "production" && process.env.TRUST_VERCEL_PROXY === "true";
}

export function mutationMode(request: Request, token?: string) {
  if (platform() && process.env.PUBLIC_MUTATIONS_ENABLED === "true") return "protected";
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL && token &&
      ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname) &&
      /^[a-f0-9]{64}$/.test(token) && request.headers.get("authorization") === "Bearer " + token)
    return "operator";
  return null;
}

// Each key has a fixed lifetime starting at the first admitted attempt.
// Check every TTL before incrementing any counter. A broken key fails closed.
export const limitScript = `
local retry = 0
for i,key in ipairs(KEYS) do
  local count = redis.call('GET',key)
  if count then
    -- Validate every counter before INCR. Redis does not roll back earlier
    -- writes when a later counter contains a malformed integer.
    if not string.match(count, '^[1-9][0-9]*$') then return -1 end
    local ttl = redis.call('PTTL',key)
    if ttl < 0 then return -1 end
    if tonumber(count) >= tonumber(ARGV[2*i-1]) then retry = math.max(retry,ttl,1) end
  end
end
if retry > 0 then return math.ceil(retry/1000) end
for i,key in ipairs(KEYS) do
  if redis.call('INCR',key) == 1 then redis.call('EXPIRE',key,ARGV[2*i]) end
end
return 0`;

const limits = {
  minute: [5, 60], day: [20, 86400], estimate: [30, 60], share: [10, 60],
  revoke: [10, 60], lead: [5, 3600], email: [5, 3600], recipient: [2, 3600],
} as const;
const policies = {
  intake: ["minute", "day"], estimate: ["estimate"], publish: ["share", "lead"],
  revoke: ["revoke"], lead: ["lead"], email: ["email", "recipient"],
} as const;
type Policy = keyof typeof policies;

function rule(name: keyof typeof limits) {
  const [maximum, seconds] = limits[name];
  const value = name === "revoke" ? process.env.REVOKE_PER_MINUTE :
    name === "email" ? process.env.REPORT_EMAIL_IP_PER_HOUR :
    name === "recipient" ? process.env.REPORT_EMAIL_RECIPIENT_PER_HOUR : undefined;
  if (value === undefined || value === "") return [maximum, seconds];
  if (!/^[1-9][0-9]?$/.test(value) || Number(value) > maximum) throw new Error();
  return [Number(value), seconds];
}

export async function admit(request: Request, policy: Policy, recipient?: string) {
  try {
    if (!platform()) throw new Error();
    if (request.headers.get("origin") !== trustedOrigin(process.env.APP_BASE_URL ?? "") ||
        request.headers.get("sec-fetch-site") === "cross-site") throw new IntakeError("forbidden_origin");
    const ip = normalizeIp(request.headers.get("x-vercel-forwarded-for") ?? "");
    const url = process.env.UPSTASH_REDIS_REST_URL ?? "";
    const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
    const secret = process.env.RATE_LIMIT_SECRET ?? "";
    if (!/^https:\/\/[a-z0-9-]{1,63}\.upstash\.io\/?$/.test(url) ||
        !/^[a-zA-Z0-9_.=+/-]{20,1024}$/.test(token) || !/^[a-f0-9]{64}$/.test(secret))
      throw new Error();
    const names = policies[policy];
    const keys = names.map(name => {
      const subject = name === "recipient" ? recipient?.trim().toLowerCase() : ip;
      if (!subject) throw new Error();
      return "tw:{limits}:" + name + ":" + createHmac("sha256", secret).update(name + ":" + subject).digest("hex");
    });
    const signal = AbortSignal.timeout(1800);
    const response = await fetch(url, {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", limitScript, keys.length, ...keys, ...names.flatMap(rule)]),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      throw new Error();
    }
    const data = await readJson(response, 1024, signal, "provider", true);
    if (!data || typeof data !== "object" || !("result" in data) || "error" in data ||
        typeof data.result !== "number" || !Number.isSafeInteger(data.result) ||
        data.result < 0 || data.result > 86400) throw new Error();
    if (data.result) throw new IntakeError("rate_limited", data.result);
    return true;
  } catch (error) {
    if (error instanceof IntakeError && ["rate_limited", "forbidden_origin"].includes(error.code)) throw error;
    throw new IntakeError("safeguards_unavailable");
  }
}

export function denied(error: unknown) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const code = error instanceof IntakeError ? error.code : "safeguards_unavailable";
  const status = code === "rate_limited" ? 429 : code === "forbidden_origin" ? 403 : 503;
  if (status === 429 && error instanceof IntakeError) headers.set("Retry-After", String(error.retry));
  return Response.json({ code }, { status, headers });
}
