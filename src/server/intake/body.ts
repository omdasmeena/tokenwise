import { intakeRequest } from "@/contracts/intake";
import { IntakeError } from "./errors";

export const requestBytes = 32 * 1024;
export const outputBytes = 32 * 1024;

export async function readJson(message: Request | Response, limit: number, signal: AbortSignal,
  side: "request" | "provider"): Promise<unknown> {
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
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof IntakeError ? error : bad;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function description(request: Request) {
  const origin = request.headers.get("origin");
  if ((origin !== null && origin !== new URL(request.url).origin) ||
      request.headers.get("sec-fetch-site") === "cross-site") throw new IntakeError("forbidden_origin");
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const encoding = request.headers.get("content-encoding");
  if (type !== "application/json" || (encoding && encoding !== "identity"))
    throw new IntakeError("unsupported_media");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new IntakeError("request_timeout")), 2000);
  try {
    const signal = AbortSignal.any([controller.signal, request.signal]);
    const parsed = intakeRequest.safeParse(await readJson(request, requestBytes, signal, "request"));
    if (!parsed.success) throw new IntakeError("invalid_request");
    return parsed.data.description;
  } finally {
    clearTimeout(timeout);
  }
}
