import { admit } from "@/server/admission";
import { reserveBudget } from "@/server/intake/budget";
import { handleIntake } from "@/server/intake/handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleIntake(request, {
    rateLimit: req => admit(req, "intake"),
    reserve: input => reserveBudget(input),
  });
}
