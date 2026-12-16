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
      capture_lead: { Args: LeadArgs; Returns: string };
    };
  };
};
