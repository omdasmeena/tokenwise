import type { LeadArgs } from "./leads/verify";
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { databaseConfig } from "./env";
import type { Database } from "./database.types";

function connect() {
  const { url, key } = databaseConfig();
  return createClient<Database>(url, key, {
    db: { retry: false },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, {
        ...init, cache: "no-store", redirect: "error", signal: init?.signal ?? AbortSignal.timeout(8000),
      }),
    },
  });
}

// The client never leaves this server boundary. Add operations only alongside
// their grants and repository-specific input/output validation.
export function createDatabase(factory = connect) {
  let client: ReturnType<typeof connect> | undefined;
  return {
    async budget(args: Database["public"]["Functions"]["intake_budget"]["Args"]) {
      client ??= factory();
      const { data, error } = await client.rpc("intake_budget", args);
      return error ? null : data;
    },
    async saveEstimate(args: Database["public"]["Functions"]["save_estimate"]["Args"]) {
      client ??= factory();
      const { data, error } = await client.rpc("save_estimate", args);
      return error ? null : data;
    },
    async publish(args: Database["public"]["Functions"]["publish_managed_report"]["Args"]) {
      client ??= factory();
      const { data, error } = await client.rpc("publish_managed_report", args);
      return error ? null : data;
    },
    async revokeByCode(args: Database["public"]["Functions"]["revoke_by_code"]["Args"]) {
      client ??= factory();
      const { data, error } = await client.rpc("revoke_by_code", args);
      return error ? null : data;
    },
    async revoke(args: Database["public"]["Functions"]["revoke_report"]["Args"]) {
      client ??= factory();
      const { data, error } = await client.rpc("revoke_report", args);
      return error ? null : data;
    },
    async readReport(slug: string) {
      client ??= factory();
      const { data, error } = await client.rpc("read_report", { p_slug: slug });
      return error ? null : data;
    },
    async claimEmail(id: string): Promise<unknown> {
      try {
        client ??= factory();
        const { data, error } = await client.rpc("claim_report_email", { p_lead: id });
        return error ? null : data;
      } catch { return null; }
    },
    async finishEmail(dispatch: string, status: "accepted" | "failed" | "unknown", provider: string | null) {
      try {
        client ??= factory();
        const { data, error } = await client.rpc("finish_report_email", {
          p_dispatch: dispatch, p_status: status, p_provider: provider,
        });
        return !error && data === true;
      } catch { return false; }
    },
    async captureLead(args: LeadArgs): Promise<"accepted" | "conflict" | "unavailable"> {
      try {
        client ??= factory();
        const { error, data } = await client.rpc("capture_lead", args);
        if (!error && (data === "accepted" || data === "conflict")) return data;
      } catch {
        // Never forward provider errors or private request details.
      }
      return "unavailable";
    },
    async checkConnection() {
      try {
        client ??= factory();
        const { error } = await client.from("estimates").select("id", { head: true }).limit(1);
        if (!error) return { ok: true } as const;
      } catch {
        // Discard transport, SDK and configuration details, including request headers.
      }
      return { ok: false, code: "database_unavailable" } as const;
    },
  };
}

export const database = createDatabase();
