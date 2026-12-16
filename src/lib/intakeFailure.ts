import { z } from "zod";
import type { IntakeError } from "@/server/intake/errors";

export const requestId = z.string().min(1).max(128);
const failure = z.strictObject({
  requestId,
  error: z.strictObject({
    code: z.string().regex(/^[a-z_]{1,64}$/), message: z.string().max(512),
    fields: z.array(z.string().max(64)).max(10),
  }),
});

type Code = ConstructorParameters<typeof IntakeError>[0];
type Action = "edit" | "retry" | "manual";
export type IntakeFailure = { message: string; action: Action; retryAt?: number };

const unavailable = "AI intake is unavailable. Continue with manual input.";
const messages = {
  invalid_json: ["edit", "The request could not be read. Check your description."],
  invalid_request: ["edit", "Enter a description of 1 to 2,000 characters."],
  forbidden_origin: ["manual", "This page cannot submit AI requests. Open TokenWise directly."],
  request_timeout: ["retry", "Sending the description timed out. Check your connection."],
  request_too_large: ["edit", "The request is too large. Shorten the description."],
  unsupported_media: ["manual", "This request format is unsupported. Use manual input."],
  intake_disabled: ["manual", "AI intake is disabled. Continue with manual input."],
  missing_configuration: ["manual", unavailable],
  safeguards_unavailable: ["manual", unavailable],
  rate_limited: ["retry", "Too many requests. Please wait before retrying."],
  provider_rate_limit: ["retry", "AI intake is busy. Please wait before retrying."],
  budget_exhausted: ["manual", "Today’s AI intake allowance has been used. Manual estimation is available."],
  provider_timeout: ["retry", "AI extraction timed out. You can retry or enter workloads manually."],
  provider_failure: ["retry", "The AI service could not complete this request. Try again later."],
  invalid_output: ["retry", "The extraction could not be verified. Try a clearer description or use manual input."],
  internal_error: ["retry", "Something went wrong during extraction. Try again later."],
} as const satisfies Record<Code, readonly [Action, string]>;

export function classifyFailure(payload: unknown): IntakeFailure {
  const parsed = failure.safeParse(payload);
  if (!parsed.success) return { action: "retry", message: "The response could not be verified. Retry or use manual input." };
  const code = parsed.data.error.code;
  if (!Object.hasOwn(messages, code)) return { action: "manual", message: unavailable };
  const [action, message] = messages[code as Code];
  return { action, message };
}

// Retry-After permits delay seconds or a server-supplied HTTP date.
export function retryTime(header: string | null, now: number) {
  if (!header) return;
  const value = header.trim();
  const seconds = /^\d+$/.test(value);
  const time = seconds ? now + Number(value) * 1000 : Date.parse(value);
  if (!Number.isSafeInteger(time) || time <= now || time > 8.64e15) return;
  if (!seconds && new Date(time).toUTCString() !== value) return;
  return time;
}
