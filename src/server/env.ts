import "server-only";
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
