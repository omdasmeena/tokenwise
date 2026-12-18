import { reportRoute } from "@/server/reports/handler";

export const POST = reportRoute("publish");
export const DELETE = reportRoute("revoke");
