import "server-only";
import { trustedOrigin } from "../env";
import { admit, denied } from "../admission";
import type { database } from "../db";
import { readJson, requestBytes } from "../intake/body";
import { IntakeError } from "../intake/errors";
import { validateLeadInput, verifyLead } from "./verify";

function reply(status: number, code: string) {
  return Response.json({ code }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function submitLead(request: Request, save: typeof database.captureLead, protect = false) {
  let origin;
  try { origin = protect ? trustedOrigin(process.env.APP_BASE_URL ?? "") : new URL(request.url).origin; }
  catch { return reply(503, "safeguards_unavailable"); }
  if (request.headers.get("origin") !== origin ||
      request.headers.get("sec-fetch-site") === "cross-site") return reply(403, "forbidden_origin");
  const encoding = request.headers.get("content-encoding");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      (encoding && encoding !== "identity")) return reply(415, "unsupported_media");

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3000)]);
  let body;
  try {
    body = await readJson(request, requestBytes, signal, "request", true);
  } catch (error) {
    if (signal.aborted) return reply(408, "timeout");
    if (error instanceof IntakeError && error.code === "request_too_large") return reply(413, error.code);
    return reply(400, "invalid_json");
  }
  if (protect) {
    try { validateLeadInput(body, request.headers.get("idempotency-key")); }
    catch { return reply(422, "invalid_submission"); }
    try { await admit(request, "lead"); } catch (error) { return denied(error); }
  }
  let args;
  try {
    args = verifyLead(body, request.headers.get("idempotency-key"), new Date().toISOString().slice(0, 10));
  } catch {
    return reply(422, "invalid_submission");
  }
  try {
    const result = await save(args);
    if (result === "accepted") return reply(200, "accepted");
    if (result === "conflict") return reply(409, "conflict");
  } catch {
    // An ambiguous transport failure is retryable with the original key.
  }
  return reply(503, "database_unavailable");
}
