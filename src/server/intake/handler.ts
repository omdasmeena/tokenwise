import "server-only";
import { intakeConfig } from "../env";
import { description } from "./body";
import { failure, IntakeError, reply } from "./errors";
import { gemini, type Provider } from "./gemini";
import { normalize } from "./normalize";
import { generation, promptVersion } from "./prompt";

// Only trusted server code can supply these dependencies. Day 4 must
// verify the complete token bound and commit a reservation before dispatch.
export type Safeguards = {
  rateLimit(request: Request): Promise<boolean>;
  reserve(input: { requestId: string; model: string; body: ReturnType<typeof generation>;
    promptVersion: string; maxInputTokens: number }): Promise<boolean>;
};

async function dispatch(provider: Provider, config: ReturnType<typeof intakeConfig>,
  body: ReturnType<typeof generation>, client: AbortSignal) {
  const controller = new AbortController();
  const expired = new IntakeError("provider_timeout");
  const signal = AbortSignal.any([client, controller.signal]);
  const timer = setTimeout(() => controller.abort(expired), 8000);
  let cancel: () => void = () => {};
  try {
    signal.throwIfAborted();
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => reject(expired);
      signal.addEventListener("abort", cancel, { once: true });
    });
    return await Promise.race([provider(config, body, signal), stopped]);
  } catch (error) {
    if (signal.aborted) throw expired;
    throw error instanceof IntakeError ? error : new IntakeError("provider_failure");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

export async function handleIntake(request: Request, guards?: Safeguards, provider: Provider = gemini) {
  const requestId = crypto.randomUUID();
  try {
    const text = await description(request);
    const config = intakeConfig();
    if (!guards?.rateLimit || !guards.reserve) throw new IntakeError("safeguards_unavailable");
    const body = generation(text);
    try {
      if (await guards.rateLimit(request) !== true) throw new IntakeError("rate_limited");
      if (await guards.reserve({ requestId, model: config.model, body, promptVersion, maxInputTokens: 4096 }) !== true)
        throw new IntakeError("budget_exhausted");
    } catch (error) {
      throw error instanceof IntakeError ? error : new IntakeError("safeguards_unavailable");
    }
    const output = await dispatch(provider, config, body, request.signal);
    return reply(requestId, normalize(output, text));
  } catch (error) {
    return failure(requestId, error);
  }
}
