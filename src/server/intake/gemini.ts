import "server-only";
import { z } from "zod";
import { readJson } from "./body";
import { IntakeError } from "./errors";
import type { generation } from "./prompt";

const envelope = z.object({
  candidates: z.tuple([z.object({
    finishReason: z.literal("STOP"),
    content: z.object({
      role: z.literal("model").optional(),
      parts: z.array(z.strictObject({
        text: z.string(), thought: z.literal(false).optional(), thoughtSignature: z.string().optional(),
      })).min(1).max(16),
    }),
  })]),
});

export type Provider = (config: { key: string; model: string }, body: ReturnType<typeof generation>,
  signal: AbortSignal, observe?: (usage: unknown, revision: unknown) => void) => Promise<string>;

// No redirects, credentials in URLs, tools, streaming generation or automatic retries.
export const gemini: Provider = async ({ key, model }, body, signal, observe) => {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
  const response = await fetch(url, {
    method: "POST", redirect: "error", cache: "no-store", signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    if (response.status === 429) {
      const retry = response.headers.get("retry-after") ?? "";
      throw new IntakeError("provider_rate_limit", /^[1-9][0-9]{0,5}$/.test(retry) ? Number(retry) : 60);
    }
    throw new IntakeError("provider_failure");
  }
  const raw = await readJson(response, 64 * 1024, signal, "provider");
  const metadata = z.object({ usageMetadata: z.unknown().optional(), modelVersion: z.unknown().optional() }).safeParse(raw);
  if (metadata.success) observe?.(metadata.data.usageMetadata, metadata.data.modelVersion);
  const parsed = envelope.safeParse(raw);
  if (!parsed.success) throw new IntakeError("invalid_output");
  return parsed.data.candidates[0].content.parts.map(part => part.text).join("");
};
