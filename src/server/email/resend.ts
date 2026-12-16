import "server-only";
import { z } from "zod";
import type { emailConfig } from "../env";
import { readJson } from "../intake/body";
import type { reportEmail } from "./template";

export type Outcome = { status: "accepted"; id: string } | { status: "failed" | "unknown" };

export async function sendReport(config: ReturnType<typeof emailConfig>, dispatch: string,
  recipient: string, message: ReturnType<typeof reportEmail>): Promise<Outcome> {
  const signal = AbortSignal.timeout(8000);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", cache: "no-store", signal,
      headers: {
        Authorization: "Bearer " + config.key, "Content-Type": "application/json",
        "Idempotency-Key": "report/" + dispatch,
      },
      body: JSON.stringify({ from: config.from, to: [recipient], ...message }),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      return { status: [400, 401, 403, 404, 422, 429].includes(response.status) ? "failed" : "unknown" };
    }
    const data = z.object({ id: z.uuid() }).parse(await readJson(response, 8192, signal, "provider"));
    return { status: "accepted", id: data.id };
  } catch {
    return { status: "unknown" };
  }
}
