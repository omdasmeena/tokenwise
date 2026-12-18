const failures = {
  invalid_json: [400, "Send valid UTF-8 JSON."],
  invalid_request: [422, "Send only a description of 1 to 2,000 characters."],
  forbidden_origin: [403, "Submit from the same origin."],
  request_timeout: [408, "The request took too long."],
  request_too_large: [413, "Request exceeds 32 KiB."],
  unsupported_media: [415, "Send uncompressed application/json."],
  intake_disabled: [503, "AI intake is disabled. Use manual entry."],
  missing_configuration: [503, "AI intake is not configured. Use manual entry."],
  safeguards_unavailable: [503, "AI intake is unavailable. Use manual entry."],
  rate_limited: [429, "Too many requests. Try again later."],
  budget_exhausted: [429, "AI intake capacity is exhausted. Use manual entry."],
  provider_rate_limit: [429, "AI capacity is temporarily limited. Try again later."],
  provider_timeout: [504, "AI intake timed out. Use manual entry or retry later."],
  provider_failure: [502, "AI intake could not complete the request."],
  invalid_output: [502, "The extraction could not be verified. Use manual entry."],
  internal_error: [500, "Unable to process this request."],
} as const;

export class IntakeError extends Error {
  constructor(readonly code: keyof typeof failures, readonly retry = 60) {
    super(code);
  }
}

export function reply(requestId: string, data: object, status = 200, retry = 60) {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Request-ID": requestId });
  if (status === 429) headers.set("Retry-After", String(retry));
  return Response.json({ requestId, ...data }, { status, headers });
}

export function failure(requestId: string, error: unknown) {
  const code = error instanceof IntakeError ? error.code : "internal_error";
  const [status, message] = failures[code];
  const fields = code === "invalid_request" ? ["description"] : [];
  return reply(requestId, { error: { code, message, fields } }, status, error instanceof IntakeError ? error.retry : 60);
}
