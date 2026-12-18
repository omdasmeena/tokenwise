import { database } from "@/server/db";
import { mutationMode } from "@/server/admission";
import { submitLead } from "@/server/leads/handler";

export async function POST(request: Request) {
  const mode = mutationMode(request, process.env.LEAD_TEST_TOKEN);
  if (!mode) return Response.json({ code: "disabled" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return submitLead(request, database.captureLead, mode === "protected");
}
