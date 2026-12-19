import { intakeRequest } from "@/contracts/intake";
import { IntakeError } from "./errors";

export const requestBytes = 32 * 1024;
export const outputBytes = 32 * 1024;

// Compare decimal values before schema validation. JSON.parse can round a
// fractional request count to an integer or underflow a nonzero share to zero.
// Normalize the scale without expanding large exponents.
function decimalKey(token: string) {
  const [mantissa, exponent = "0"] = token.split(/[eE]/);
  const [whole, fraction = ""] = mantissa.split(".");
  const digits = (whole + fraction).replace(/^-?0*/, "");
  if (!digits) return "0";
  const scale = Number(exponent) - fraction.length + digits.length;
  let end = digits.length;
  while (digits[end - 1] === "0") end--;
  return digits.slice(0, end) + "e" + scale;
}

// Parse syntax first, then inspect original tokens before trusting JS's
// last-key-wins and number rounding behavior. Both inputs are byte bounded.
export function providerJson(text: string, mode: "provider" | "extraction" | "exact" = "provider"): unknown {
  const value: unknown = JSON.parse(text);
  const stack: Set<string>[] = [];
  const tokens = /"(?:[^"\\]|\\.)*"(\s*:)?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  for (const [token, colon] of text.matchAll(tokens)) {
    if (token === "{") stack.push(new Set());
    else if (token === "}") stack.pop();
    else if (colon) {
      const key = JSON.parse(token.slice(0, -colon.length));
      const keys = stack[stack.length - 1];
      if (keys.has(key) || ["__proto__", "constructor", "prototype"].includes(key))
        throw new IntakeError("invalid_output");
      keys.add(key);
    } else if (mode === "exact" && token[0] !== '"' && decimalKey(token) !== decimalKey(String(Number(token)))) {
      throw new IntakeError("invalid_json");
    } else if (mode === "extraction" && token[0] !== '"' && (
      !/^\d+(?:\.\d0*)?$/.test(token) ||
      (Number.isInteger(Number(token)) && /\.[1-9]/.test(token))
    )) {
      // No exponent underflow or fractions rounded to valid tenths.
      throw new IntakeError("invalid_output");
    }
  }
  return value;
}

export async function readJson(message: Request | Response, limit: number, signal: AbortSignal,
  side: "request" | "provider", exactNumbers = false): Promise<unknown> {
  const bad = new IntakeError(side === "request" ? "invalid_json" : "invalid_output");
  const large = new IntakeError(side === "request" ? "request_too_large" : "invalid_output");
  const length = message.headers.get("content-length");
  if (length !== null && !/^\d+$/.test(length)) throw bad;
  if (length !== null && Number(length) > limit) throw large;
  if (!message.body) throw bad;
  const reader = message.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const bytes = new Uint8Array(limit);
  let size = 0;
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      signal.throwIfAborted();
      if (chunk.done) break;
      if (size + chunk.value.byteLength > limit) {
        cancel();
        throw large;
      }
      bytes.set(chunk.value, size);
      size += chunk.value.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size));
    if (exactNumbers) return providerJson(text, "exact");
    return side === "provider" ? providerJson(text) : JSON.parse(text);
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof IntakeError ? error : bad;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function description(request: Request, expected = new URL(request.url).origin) {
  const origin = request.headers.get("origin");
  if ((origin !== null && origin !== expected) ||
      request.headers.get("sec-fetch-site") === "cross-site") throw new IntakeError("forbidden_origin");
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const encoding = request.headers.get("content-encoding");
  if (type !== "application/json" || (encoding && encoding !== "identity"))
    throw new IntakeError("unsupported_media");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new IntakeError("request_timeout")), 2000);
  try {
    const signal = AbortSignal.any([controller.signal, request.signal]);
    const parsed = intakeRequest.safeParse(await readJson(request, requestBytes, signal, "request", true));
    if (!parsed.success) throw new IntakeError("invalid_request");
    return parsed.data.description;
  } finally {
    clearTimeout(timeout);
  }
}
