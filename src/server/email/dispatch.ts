import "server-only";
import { z } from "zod";
import { database } from "../db";
import { emailConfig } from "../env";
import { sendReport, type Outcome } from "./resend";
import { checkedPreview } from "../reports/projection";
import { reportEmail } from "./template";

const state = z.enum(["not_requested", "pending", "sending", "accepted", "failed", "unknown"]);
const claim = z.strictObject({
  status: z.literal("claimed"), dispatch: z.uuid(), recipient: z.string(),
  slug: z.string(), snapshot: z.unknown(),
});

type Binding = { recipient: string; slug: string; previewDigest: string };

type Dependencies = {
  binding?: Binding;
  store: Pick<typeof database, "claimEmail" | "finishEmail">;
  send: typeof sendReport;
  admit: () => Promise<boolean>;
};

// Claim only after the authorized publication commits and delivery admission succeeds.
export function createDispatcher({ store, send, admit, binding }: Dependencies) {
  return async (lead: string): Promise<z.infer<typeof state> | "disabled"> => {
    if (!z.uuid().safeParse(lead).success) return "not_requested";
    let config;
    try {
      if (process.env.REPORT_EMAIL_ENABLED !== "true" || !await admit()) return "disabled";
      config = emailConfig();
    } catch { return "disabled"; }

    try {
      const record = await store.claimEmail(lead);
      const prior = z.strictObject({ status: state }).safeParse(record);
      if (prior.success) return prior.data.status;
      const { dispatch, recipient, slug, snapshot } = claim.parse(record);
      let outcome: Outcome = { status: "failed" };
      try {
        z.email().max(254).parse(recipient);
        const { view, hash } = checkedPreview(snapshot);
        if (binding && (binding.previewDigest !== hash || binding.slug !== slug || binding.recipient !== recipient))
          throw new Error("Invalid claim");
        const message = reportEmail(config.origin, slug, view);
        // Once dispatch begins, any exception is ambiguous.
        outcome = { status: "unknown" };
        outcome = await send(config, dispatch, recipient, message);
      } catch {
        // Do not log private inputs or provider exceptions.
      }
      const recorded = await store.finishEmail(dispatch, outcome.status,
        outcome.status === "accepted" ? outcome.id : null);
      return recorded ? outcome.status : "unknown";
    } catch { return "unknown"; }
  };
}

export function dispatchReport(lead: string, admit?: Dependencies["admit"], binding?: Binding) {
  if (!admit || !binding) return Promise.resolve("disabled" as const);
  return createDispatcher({ store: database, send: sendReport, admit, binding })(lead);
}
