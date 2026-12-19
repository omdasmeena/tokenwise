import { config } from "zod/v4/core";

// Skip Zod's Function constructor probe before client schemas initialize.
// Keep the production CSP free of unsafe-eval.
config({ jitless: true });
