import type { LeadArgs } from "./leads/verify";
// Extend this view of the schema only when a repository needs more access.
export type Database = {
  public: {
    Tables: {
      estimates: {
        Row: { id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      intake_budget: { Args: {
        p_id: string; p_action: "reserve" | "dispatch" | "release" | "settle" | "violation";
        p_amount: number | null;
      }; Returns: unknown };
      save_estimate: { Args: {
        p_request: string; p_owner: string; p_payload: string; p_snapshot: string; p_preview: string;
      }; Returns: unknown };
      publish_managed_report: { Args: {
        p_id: string; p_owner: string; p_request: string; p_digest: string;
        p_share: boolean; p_email: string | null; p_email_consent: boolean; p_revocation: string;
      }; Returns: unknown };
      revoke_by_code: { Args: { p_slug: string; p_revocation: string }; Returns: unknown };
      revoke_report: { Args: { p_id: string; p_owner: string }; Returns: unknown };
      read_report: { Args: { p_slug: string }; Returns: unknown };
      claim_report_email: { Args: { p_lead: string }; Returns: unknown };
      finish_report_email: {
        Args: { p_dispatch: string; p_status: "accepted" | "failed" | "unknown"; p_provider: string | null };
        Returns: boolean;
      };
      capture_lead: { Args: LeadArgs; Returns: string };
    };
  };
};
