import "server-only";
import { z } from "zod";
import { IntakeError } from "./intake/errors";

export function intakeConfig() {
  if (process.env.AI_INTAKE_ENABLED !== "true") throw new IntakeError("intake_disabled");
  const key = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_INTAKE_MODEL?.trim();
  if (!key || !model || !/^gemini-[a-z0-9][a-z0-9.-]{0,99}$/.test(model) ||
      model.includes("..") || model.endsWith("-latest")) throw new IntakeError("missing_configuration");
  return { key, model };
}

export function databaseConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  // Only a hosted project origin may receive the secret. Never follow redirects.
  if (!url || !/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url) ||
      !key || !/^sb_secret_[A-Za-z0-9_-]{20,256}$/.test(key))
    throw new Error("Database configuration unavailable");
  return { url, key };
}

export function trustedOrigin(value: string) {
  if (!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/?$/.test(value)
      || value.length > 262 || new URL(value).hostname.endsWith(".localhost"))
    throw new Error("Invalid application origin");
  return new URL(value).origin;
}

export function emailConfig() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!key || !/^re_[A-Za-z0-9_-]{16,256}$/.test(key) ||
      !from || from.toLowerCase().endsWith("@resend.dev") || from.length > 254 || !z.email().safeParse(from).success)
    throw new Error("Email configuration unavailable");
  return { key, from, origin: trustedOrigin(process.env.APP_BASE_URL ?? "") };
}
