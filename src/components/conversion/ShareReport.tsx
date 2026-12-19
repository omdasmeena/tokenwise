import { useRef, useState } from "react";
import type { PublicSnapshotV1 } from "@/server/reports/snapshot";
import { emailNotice } from "@/contracts/email";
import type { LeadContext } from "./LeadForm";
import { PublicReport } from "../results/PublicReport";

type Saved = { estimateId: string; ownerToken: string; previewDigest: string; preview: PublicSnapshotV1 };
const button = "rounded-lg bg-violet-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60";
const messages = new Map([
  ["email_disabled", "Report email is unavailable. Uncheck the email option to publish a link."],
  ["disabled", "Sharing is closed pending production safeguards. Your calculation is unchanged."],
  ["invalid_consent", "Check sharing consent and the optional email address."],
  ["conflict", "This request conflicts with a previous save. Recalculate to start a new preview."],
  ["stale_preview", "The preview changed. Recalculate before sharing."],
  ["unauthorized", "Private estimate unavailable. Recalculate to start again."],
  ["expired", "The estimate expired. Recalculate to start again."],
  ["gone", "The report expired or was revoked."],
  ["unpriced", "No priced workloads are available to share."],
  ["invalid_workloads", "Check the workloads and calculate again."],
  ["request_too_large", "Reduce the number or length of workloads."],
]);

export function ShareReport({ context }: { context: LeadContext }) {
  const [saved, setSaved] = useState<Saved>();
  const [link, setLink] = useState("");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [email, setEmail] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const retry = useRef<{ body: string; key: string } | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);

  async function submit(action: "save" | "share" | "revoke", form?: HTMLFormElement) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    try {
      const data = form && new FormData(form);
      const auth = saved && { estimateId: saved.estimateId, ownerToken: saved.ownerToken };
      const body = JSON.stringify(action === "save" ? context : action === "revoke" ?
        (code ? { managementCode: code } : auth) : {
        ...auth, previewDigest: saved?.previewDigest, shareConsent: data?.has("shareConsent"),
        emailRequest: process.env.SHOW_REPORT_EMAIL === "true" && email
          ? { email: data?.get("email"), consent: data?.has("emailConsent") } : undefined,
      });
      if (!retry.current || retry.current.body !== body || action === "save")
        retry.current = { key: crypto.randomUUID(), body };
      const response = await fetch(action === "save" ? "/api/estimates" : "/api/reports", {
        method: action === "revoke" ? "DELETE" : "POST", body, cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json", "Idempotency-Key": retry.current.key },
        signal: AbortSignal.timeout(25000),
      });
      const result = await response.json();
      if (!response.ok) {
        if (["expired", "stale_preview", "unauthorized", "gone"].includes(result.code)) {
          setSaved(undefined);
          setLink("");
          setCode("");
          setShowCode(false);
          setEmail(false);
          retry.current = null;
        }
        setNotice(messages.get(result.code) ?? "Report service unavailable. Retry with the same details.");
        return;
      }
      if (action === "save" && result.code === "saved") {
        const { estimateId, ownerToken, previewDigest, preview } = result;
        setSaved({ estimateId, ownerToken, previewDigest, preview });
        setNotice("Saved privately. Review the exact public preview below.");
      } else if (action === "share" && result.code === "published" &&
          typeof result.url === "string" && result.url.startsWith(location.origin + "/r/") &&
          /^[a-f0-9]{64}$/.test(result.url.slice(location.origin.length + 3))) {
        setLink(result.url);
        setCode(result.managementCode ?? "");
        setNotice("Report published. " + emailNotice(result.emailStatus));
      } else if (action === "revoke" && result.code === "revoked") {
        setSaved(undefined);
        setEmail(false);
        setLink("");
        setCode("");
        setShowCode(false);
        setNotice("Public link revoked.");
      } else throw new Error();
      retry.current = null;
    } catch {
      setNotice("Unable to confirm the request. Retry with the same details.");
    } finally {
      pending.current = false;
      setBusy(false);
      requestAnimationFrame(() => feedback.current?.focus());
    }
  }

  return <section className="card space-y-4" aria-labelledby="share-title">
    <h3 id="share-title" className="font-semibold">Save and share report</h3>
    <p role="status" tabIndex={-1} ref={feedback}>{busy ? "Working…" : notice}</p>
    {!saved ? <>
      {process.env.SHOW_PUBLIC_FORMS === "true" || process.env.SHOW_LOCAL_FIXTURES === "true" ? <>
        {process.env.SHOW_LOCAL_FIXTURES === "true" && <p>Local testing only. Public sharing is closed.</p>}
        <p className="hint">Save workloads privately for 24 hours and preview before sharing.</p>
        <button type="button" disabled={busy} className={button} onClick={() => submit("save")}>Save and preview</button>
      </> : <p className="hint">Public sharing is currently closed.</p>}
    </> : link ? <>
      <a className="block wrap-anywhere underline" href={link} target="_blank" rel="noreferrer">{link}</a>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={button} disabled={busy} onClick={async () => {
          try { await navigator.clipboard.writeText(link); setNotice("Link copied."); }
          catch { setNotice("Select the link above to copy it manually."); }
        }}>Copy link</button>
        <button type="button" disabled={busy} onClick={() => {
          if (window.confirm("Permanently disable this public report link?")) void submit("revoke");
        }}>Revoke public link</button>
      </div>
      {code ? <div className="space-y-3 rounded-xl bg-violet-50 p-4 text-sm">
        <h4 className="font-semibold">Save your private management code</h4>
        <p>Anyone with this code can revoke the report for its full 90-day lifetime. Keep it separate from the public link.
          Save it before editing, recalculating or leaving this page. We cannot recover a lost code.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={button} disabled={busy} onClick={async () => {
            try { await navigator.clipboard.writeText(code); setNotice("Private code copied. Store it securely."); }
            catch { setShowCode(true); setNotice("Select the private code below to copy it manually."); }
          }}>Copy private code</button>
          <button type="button" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
            {showCode ? "Hide private code" : "Show private code"}
          </button>
        </div>
        {showCode && <input className="w-full rounded border bg-white p-2" readOnly autoComplete="off"
          aria-label="Your private management code" onFocus={event => event.target.select()} value={code} />}
        <p>To revoke later, open TokenWise and choose Revoke a shared report.</p>
      </div> : <p className="warning">This older report has no management code. Revoke here before leaving and within 24 hours of saving.</p>}
    </> : <>
      <PublicReport view={saved.preview} preview />
      <p className="warning">Anyone with the link can view these details for 90 days. Forwarded copies and third-party previews may persist. Names and contacts stay private.
        Stay here until publication finishes, then save the private code to revoke later. It cannot be recovered.</p>
      <form aria-label="Share report" onSubmit={event => { event.preventDefault(); void submit("share", event.currentTarget); }}>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
          <label><input type="checkbox" name="shareConsent" required /> I agree to publish this exact preview (required).</label>
          {process.env.SHOW_REPORT_EMAIL === "true" ? <>
            <label><input type="checkbox" name="emailConsent" checked={email} onChange={e => setEmail(e.target.checked)} /> I also request a report email.</label>
            {email && <label className="field">Report email (required)<input type="email" name="email" required maxLength={254} /></label>}
          </> : <p>Copy the link after publishing. Report email is unavailable.</p>}
          <button className={button} type="submit">Publish report</button>
        </fieldset>
      </form>
    </>}
  </section>;
}
