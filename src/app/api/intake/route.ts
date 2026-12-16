import { handleIntake } from "@/server/intake/handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  // No live safeguards installed yet. Environment flags alone cannot dispatch.
  return handleIntake(request);
}
