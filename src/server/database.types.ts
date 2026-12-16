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
      claim_report_email: { Args: { p_lead: string }; Returns: unknown };
      finish_report_email: {
        Args: { p_dispatch: string; p_status: "accepted" | "failed" | "unknown"; p_provider: string | null };
        Returns: boolean;
      };
      capture_lead: { Args: LeadArgs; Returns: string };
    };
  };
};
