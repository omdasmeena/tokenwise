import { useRef, useState } from "react";

export function RevokeReport() {
  const field = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function revoke() {
    const managementCode = field.current?.value.trim();
    if (pending.current) return;
    if (!managementCode || !/^tw1\.[a-f0-9]{64}\.[a-f0-9]{64}$/.test(managementCode)) {
      setInvalid(true);
      field.current?.focus();
      setNotice("Paste the complete private code starting with tw1.");
      return;
    }
    if (!window.confirm("Permanently disable this public report link?")) return;
    pending.current = true;
    setBusy(true);
    setNotice("Revoking link…");
    try {
      const response = await fetch("/api/reports", {
        method: "DELETE", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ managementCode }),
      });
      if (response.ok && (await response.json()).code === "revoked") {
        if (field.current) field.current.value = "";
        setNotice("Public link revoked. Previously downloaded copies may remain.");
      } else if (response.status === 404 || response.status === 422) {
        setNotice("Check the private code. The report may have expired.");
      } else if (response.status === 429) {
        setNotice("Too many attempts. Wait before trying again.");
      } else throw new Error();
    } catch {
      setNotice("Revocation could not be confirmed. Keep the code and try again.");
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  return <details id="manage-report" className="card mt-5" onToggle={event => {
    if (!event.currentTarget.open && field.current) {
      field.current.value = "";
      setInvalid(false);
      setNotice("");
    }
  }}>
    <summary className="cursor-pointer font-semibold text-violet-800">Revoke a shared report</summary>
    <p id="code-hint" className="hint mt-3">Use the private code you saved when sharing. Revocation permanently disables the public link.
      Lost codes cannot be recovered. Older links without a code can only be revoked from the original active estimate.</p>
    <form className="mt-4 grid gap-3" autoComplete="off" onSubmit={event => {
      event.preventDefault();
      void revoke();
    }}>
      <label className="field">Private management code (required)
        <input ref={field} type="password" autoComplete="off" spellCheck={false} required
          aria-invalid={invalid} aria-describedby="code-hint code-status"
          onChange={() => { setInvalid(false); setNotice(""); }} maxLength={140} disabled={busy} placeholder="tw1.…" />
      </label>
      <button type="submit" disabled={busy} className="justify-self-start rounded-lg bg-red-800 px-4 py-3 font-semibold text-white disabled:opacity-60">
        Revoke link permanently
      </button>
      <p id="code-status" role="status" className="text-sm">{notice}</p>
    </form>
  </details>;
}
