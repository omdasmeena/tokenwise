import { useRef, useState } from "react";
import type { WorkloadDraft } from "@/contracts/workload";
import type { Review } from "@/domain/cost/plans";
import { bands, contact, type Purpose } from "@/contracts/lead";

export type LeadContext = { workloads: WorkloadDraft[]; reviews: Record<string, Review> };

export function LeadForm({ purpose, context, efficient }: {
  purpose: Purpose; context: LeadContext; efficient?: boolean;
}) {
  const meterline = purpose === "meterline";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  const pending = useRef(false);
  const retry = useRef<{ body: string; key: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || done) return;
    const entries = new FormData(event.currentTarget);
    const fields = contact.safeParse({
      email: entries.get("email"),
      company: String(entries.get("company") ?? "").trim() || undefined,
      role: String(entries.get("role") ?? "").trim() || undefined,
      spendBand: entries.get("spendBand") || undefined,
    });
    if (!fields.success || entries.get("consent") !== purpose) {
      requestAnimationFrame(() => feedback.current?.focus());
      setError("Check your email, optional fields and contact consent.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ ...fields.data, purpose, consent: purpose, ...context });
      if (retry.current?.body !== body) retry.current = { body, key: crypto.randomUUID() };
      const response = await fetch("/api/leads", {
        method: "POST", body, redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json", "Idempotency-Key": retry.current.key },
      });
      const data = await response.json();
      if (response.status === 200 && data?.code === "accepted") {
        retry.current = null;
        setDone("Your details were saved. No confirmation email was sent.");
      } else if (data?.code === "disabled") {
        setError("Registration is currently closed. Your estimate is still available.");
      } else if (response.status === 422 || response.status === 409) {
        setError("Check your contact details and recalculate before submitting again.");
      } else {
        setError("Registration is unavailable. Please retry with the same details.");
      }
    } catch {
      setError("Could not confirm registration. Retry with the same details.");
    } finally {
      pending.current = false;
      setBusy(false);
      requestAnimationFrame(() => feedback.current?.focus());
    }
  }

  return <section className="card space-y-3">
    <h3 id="lead-title" className="font-semibold">{meterline ? "Explore Meterline committed capacity" : "Price alerts"}</h3>
    <p className="text-sm">{meterline ?
      "Estimated monthly savings with commitment exceed $1,000. Meterline is fictional and the discount is hypothetical." :
      efficient ? "No cheaper qualified plan was found before commitment." : "Estimated monthly savings are below $50."}</p>
    <p role="status" ref={feedback} tabIndex={-1} className={error ? "warning" : "text-sm"}>
      {done ? "Request accepted. " + done : busy ? "Submitting…" : error}
    </p>
    {process.env.SHOW_PUBLIC_FORMS !== "true" && process.env.SHOW_LOCAL_FIXTURES !== "true"
      ? <p>Public signup is closed.</p> : !done && <form aria-labelledby="lead-title" onSubmit={submit}>
      {process.env.SHOW_LOCAL_FIXTURES === "true" && <p>Test registrations only. Public signup is closed.</p>}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <legend className="hint">Submitting saves your contact details and workloads privately.
          Nothing is published. No confirmation email will be sent. Future contact is not guaranteed.</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">Email (required)<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
          <label className="field">Company (optional)<input name="company" maxLength={100} autoComplete="organization" /></label>
          <label className="field">Role (optional)<input name="role" maxLength={100} autoComplete="organization-title" /></label>
          <label className="field">Monthly AI spend (optional)
            <select name="spendBand" className="appearance-auto!">
              <option value="">Prefer not to say</option>
              {bands.map(band => <option key={band}>{band}</option>)}
            </select>
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1 shrink-0" type="checkbox" name="consent" required value={purpose} />
          <span>Required: {meterline ? "I agree to be contacted by email about this Meterline inquiry." :
            "I agree to receive ongoing email alerts about model price changes."}</span>
        </label>
        <button type="submit" className="rounded-lg bg-violet-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {meterline ? "Request a call with Meterline" : "Register interest in price alerts"}
        </button>
      </fieldset>
    </form>}
  </section>;
}
