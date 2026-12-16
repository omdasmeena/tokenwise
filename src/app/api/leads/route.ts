import { database } from "@/server/db";
import { submitLead } from "@/server/leads/handler";

// Until persistent admission controls exist, only an operator on a
// development instance can exercise the RPC. Never ship the token to React.
export async function POST(request: Request) {
  const token = process.env.LEAD_TEST_TOKEN;
  if (process.env.NODE_ENV !== "development" || !token || !/^[a-f0-9]{64}$/.test(token) ||
      request.headers.get("authorization") !== "Bearer " + token) {
    return Response.json({ code: "disabled" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return submitLead(request, database.captureLead);
}
