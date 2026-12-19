import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { contact } from "@/contracts/lead";
import { admit, denied, mutationMode } from "../admission";
import { database } from "../db";
import { dispatchReport } from "../email/dispatch";
import { trustedOrigin } from "../env";
import { readJson, requestBytes } from "../intake/body";
import { IntakeError } from "../intake/errors";
import { privateSnapshot, validateSnapshotInput } from "./snapshot";
import { checkedPreview, digest, project } from "./projection";

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const estimate = z.strictObject({ workloads: z.array(z.unknown()).min(1).max(20), reviews: z.record(z.string(), z.unknown()) });
const owner = z.strictObject({ estimateId: z.uuid(), ownerToken: hex });
const management = z.strictObject({
  managementCode: z.string().regex(/^tw1\.[a-f0-9]{64}\.[a-f0-9]{64}$/),
});
const share = owner.extend({
  previewDigest: hex, shareConsent: z.literal(true),
  emailRequest: z.strictObject({ email: contact.shape.email, consent: z.literal(true) }).optional(),
});
const published = z.strictObject({
  code: z.literal("published"), slug: hex, created: z.boolean(), managed: z.boolean().optional(), lead: z.uuid().nullable(),
  emailStatus: z.enum(["pending", "sending", "accepted", "failed", "unknown"]).nullish(),
});
const errors = { conflict: 409, stale_preview: 409, expired: 410, unauthorized: 404, gone: 410, invalid_consent: 422 };
const reply = (status: number, code: string, fields: object = {}) =>
  Response.json({ code, ...fields }, { status, headers: { "Cache-Control": "private, no-store" } });

export function reportOrigin() {
  const value = process.env.APP_BASE_URL ?? "";
  if (process.env.NODE_ENV === "development" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/?$/.test(value))
    return new URL(value).origin;
  return trustedOrigin(value);
}

export async function loadReport(slug: string, read = database.readReport) {
  if (!hex.safeParse(slug).success) return null;
  try {
    const record = z.strictObject({ snapshot: z.unknown(), digest: hex }).parse(await read(slug));
    const { view, hash } = checkedPreview(record.snapshot);
    return record.digest === hash ? view : null;
  } catch { return null; }
}

type Store = Pick<typeof database, "saveEstimate" | "publish" | "revoke"> & Partial<Pick<typeof database, "revokeByCode">>;
type Action = "estimate" | "publish" | "revoke";

// The route gate is separate so tests can exercise the real validation and RPC boundary offline.
export async function handleReport(request: Request, action: Action, store: Store, origin: string, send = dispatchReport, protect = false) {
  if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site")
    return reply(403, "forbidden_origin");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      (request.headers.get("content-encoding") ?? "identity") !== "identity") return reply(415, "unsupported_media");
  const key = z.uuidv4().safeParse(request.headers.get("idempotency-key"));
  if (!key.success) return reply(422, "invalid_request");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3000)]);
  let body;
  try {
    body = await readJson(request, requestBytes, signal, "request", true);
  } catch (err) {
    if (signal.aborted) return reply(408, "timeout");
    return err instanceof IntakeError && err.code === "request_too_large" ?
      reply(413, err.code) : reply(400, "invalid_json");
  }
  try {
    if (action === "estimate") {
      const input = estimate.safeParse(body);
      if (!input.success) return reply(422, "invalid_request");
      if (protect) {
        try { validateSnapshotInput(input.data.workloads, input.data.reviews); }
        catch { return reply(422, "invalid_workloads"); }
        await admit(request, action);
      }
      let snapshot;
      try {
        snapshot = privateSnapshot(input.data.workloads, new Date().toISOString().slice(0, 10), input.data.reviews);
      } catch { return reply(422, "invalid_workloads"); }
      const preview = project(snapshot);
      if (!preview) return reply(422, "unpriced");
      const token = randomBytes(32).toString("hex");
      const result = await store.saveEstimate({
        p_request: key.data, p_owner: digest(token), p_payload: digest(JSON.stringify(input.data)),
        p_snapshot: JSON.stringify(snapshot), p_preview: JSON.stringify(preview.view),
      });
      if (z.object({ code: z.literal("conflict") }).safeParse(result).success) return reply(409, "conflict");
      const saved = z.strictObject({ code: z.literal("saved"), id: z.uuid() }).parse(result);
      return reply(200, "saved", { estimateId: saved.id, ownerToken: token,
        preview: preview.view, previewDigest: preview.hash, result: snapshot.result_json });
    }
    if (action === "revoke" && body && typeof body === "object" && "managementCode" in body) {
      const parsed = management.safeParse(body);
      if (!parsed.success) return reply(422, "invalid_request");
      if (protect) await admit(request, action);
      const [, slug, secret] = parsed.data.managementCode.split(".");
      const result = await store.revokeByCode?.({ p_slug: slug, p_revocation: digest(secret) });
      const { code } = z.strictObject({ code: z.enum(["revoked", "unauthorized"]) }).parse(result);
      return reply(code === "revoked" ? 200 : 404, code);
    }
    const parsed = (action === "revoke" ? owner : share).safeParse(body);
    if (!parsed.success) return reply(422, action === "revoke" ? "invalid_request" : "invalid_consent");
    const auth = { p_id: parsed.data.estimateId, p_owner: digest(parsed.data.ownerToken) };
    const input = action === "publish" ? share.parse(body) : null;
    if (protect) await admit(request, action);
    if (protect && input?.emailRequest && process.env.REPORT_EMAIL_ENABLED !== "true")
      return reply(422, "email_disabled");
    // The random owner token is the HMAC key. Replays reproduce the capability
    // without keeping either bearer credential in the database.
    const secret = input ? createHmac("sha256", input.ownerToken)
      .update("tokenwise:revoke:v1:" + input.estimateId.toLowerCase()).digest("hex") : "";
    const result = input ? await store.publish({ ...auth, p_revocation: digest(secret), p_request: key.data, p_share: input.shareConsent,
      p_digest: input.previewDigest, p_email: input.emailRequest?.email ?? null,
      p_email_consent: !!input.emailRequest }) : await store.revoke(auth);
    const failure = z.object({ code: z.enum(Object.keys(errors) as (keyof typeof errors)[]) }).safeParse(result);
    if (failure.success) return reply(errors[failure.data.code], failure.data.code);
    if (!input) {
      z.strictObject({ code: z.literal("revoked") }).parse(result);
      return reply(200, "revoked");
    }
    const report = published.parse(result);
    let emailStatus: string = input.emailRequest ? report.emailStatus ?? "unknown" : "not_requested";
    if (report.created && report.lead && input.emailRequest) {
      const recipient = input.emailRequest.email;
      try {
        emailStatus = protect
          ? await send(report.lead, () => admit(request, "email", recipient), {
            slug: report.slug, recipient, previewDigest: input.previewDigest,
          })
          : await send(report.lead);
      } catch { emailStatus = "unknown"; }
    } else if (emailStatus === "pending" && process.env.REPORT_EMAIL_ENABLED !== "true") {
      emailStatus = "disabled";
    }
    return reply(report.created ? 201 : 200, "published", {
      url: origin + "/r/" + report.slug, emailStatus,
      managementCode: report.managed ? "tw1." + report.slug + "." + secret : undefined,
    });
  } catch (error) {
    return error instanceof IntakeError ? denied(error) : reply(503, "unavailable");
  }
}

export function reportRoute(action: Action) {
  return async (request: Request) => {
    const mode = mutationMode(request, process.env.REPORT_TEST_TOKEN);
    if (!mode) return reply(503, "disabled");
    try { return await handleReport(request, action, database, reportOrigin(), dispatchReport, mode === "protected"); }
    catch { return reply(503, "unavailable"); }
  };
}
