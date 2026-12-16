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
  signal: AbortSignal) => Promise<string>;

// No redirects, credentials in URLs, tools, streaming generation or automatic retries.
export const gemini: Provider = async ({ key, model }, body, signal) => {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
  const response = await fetch(url, {
    method: "POST", redirect: "error", cache: "no-store", signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    throw new IntakeError(response.status === 429 ? "provider_rate_limit" : "provider_failure");
  }
  const parsed = envelope.safeParse(await readJson(response, 64 * 1024, signal, "provider"));
  if (!parsed.success) throw new IntakeError("invalid_output");
  return parsed.data.candidates[0].content.parts.map(part => part.text).join("");
};
