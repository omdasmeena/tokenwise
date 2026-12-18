import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { contact, purpose } from "@/contracts/lead";
import { dashboard } from "@/lib/dashboard";
import { privateSnapshot, validateSnapshotInput } from "../reports/snapshot";

const submission = contact.extend({
  purpose,
  consent: purpose,
  workloads: z.array(z.unknown()).min(1).max(20),
  reviews: z.record(z.string(), z.unknown()),
}).refine(value => value.purpose === value.consent);

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function validateLeadInput(body: unknown, key: string | null) {
  z.uuidv4().parse(key);
  const { workloads, reviews } = submission.parse(body);
  validateSnapshotInput(workloads, reviews);
}

export function verifyLead(body: unknown, key: string | null, date: string) {
  const request = z.uuidv4().parse(key).toLowerCase();
  const { workloads, reviews, ...fields } = submission.parse(body);
  const snapshot = privateSnapshot(workloads, date, reviews);
  const message = dashboard(snapshot.result_json, "offPeak")?.message;
  const allowed = message === "meterline" ? "meterline" :
    message === "efficient" || message === "alerts" ? "price_alert" : null;
  if (fields.purpose !== allowed) throw new Error("Ineligible");

  // Only normalized submitted inputs identify a retry. Never hash a fresh
  // owner nonce, a clock value or recomputed financial outputs into the key.
  const ordered = Object.entries(reviews).sort(([a], [b]) => a.localeCompare(b))
    .map(([id, review]) => [id, Object.entries(review as object).sort(([a], [b]) => a.localeCompare(b))]);
  return {
    p_request: request,
    p_session: digest("lead-v1:" + request),
    p_payload: digest(JSON.stringify([fields, snapshot.rows_json, ordered])),
    p_owner: digest(randomBytes(32).toString("hex")),
    p_contact: JSON.stringify(fields),
    p_snapshot: JSON.stringify(snapshot),
  };
}

export type LeadArgs = ReturnType<typeof verifyLead>;
