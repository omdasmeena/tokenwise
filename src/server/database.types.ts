// Deliberately limited to the Data API permissions in the foundation migration.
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
    Functions: Record<never, never>;
  };
};
