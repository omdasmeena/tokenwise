import { useEffect, useRef, useState } from "react";
import { intakeRequest } from "@/contracts/intake";
import { maxWorkloads, type ModelOption } from "@/contracts/workload";
import { validateWorkloads } from "@/contracts/workloadSchema";
import { editReview, requestIntake, type IntakeReview } from "@/lib/intakeReview";
import { WorkloadRow } from "./WorkloadRow";

type Props = {
  options: ModelOption[];
  count: number;
  onImport: (review: IntakeReview, replace: boolean) => boolean;
};

const limit = intakeRequest.shape.description.maxLength ?? 2000;
const primary = "min-h-11 rounded-lg bg-violet-700 px-5 py-2 text-sm font-semibold text-white enabled:cursor-pointer enabled:hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-600";
const labels = { explicit: "Explicit", inferred: "AI-inferred", missing: "Missing" };

export function Intake({ options, count, onImport }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<IntakeReview | null>(null);
  const [replace, setReplace] = useState(false);
  const active = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewing = !!draft;

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (reviewing) heading.current?.focus();
  }, [reviewing]);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setNotice("Request cancelled. Your description is still here.");
  }

  async function extract() {
    if (active.current || !intakeRequest.safeParse({ description: text }).success) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setNotice("");
    try {
      const result = await requestIntake(text, options, controller.signal);
      if (controller.signal.aborted) return;
      if (typeof result === "string") setNotice(result);
      else setDraft(result);
    } catch {
      if (!controller.signal.aborted) setNotice("Unable to read a verified response. Try manual input.");
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  if (!draft) return (
    <form className="card grid gap-4" aria-labelledby="ai-title" onSubmit={event => {
      event.preventDefault();
      void extract();
    }}>
      <div>
        <label htmlFor="description">Describe your workloads</label>
        <p id="privacy" className="hint mt-1">Include models, monthly requests and average tokens per request.
          Leave out confidential information and credentials. Descriptions may be sent to Gemini.</p>
      </div>
      <textarea id="description" required rows={5} maxLength={limit} value={text}
        aria-describedby="privacy length" autoComplete="off"
        className="w-full min-w-0 resize-y rounded-lg border border-slate-300 p-3 text-base"
        placeholder="Our support chatbot uses GPT-6.3 Astra for 100k requests a month, averaging 1,000 input and 250 output tokens."
        onChange={event => {
          if (active.current) cancel();
          else setNotice("");
          setText(event.target.value);
        }} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span id="length" className="hint">{text.length} / {limit} characters</span>
        {busy ? <button type="button" className="check" onClick={cancel}>Cancel request</button>
          : <button className={primary} disabled={!text.trim()} type="submit">Extract workloads</button>}
      </div>
      <p className="hint" role="status">{busy ? "Extracting workloads…" : notice ||
        "AI intake is currently unavailable until usage safeguards are enabled. Manual input is available."}</p>
    </form>
  );

  const { errors, result } = validateWorkloads(draft.items.map(item => item.row));
  const overflow = !replace && count + draft.items.length > maxWorkloads;
  const ready = result.success && !overflow;
  function focusIssue() {
    if (overflow) document.getElementById("import-mode")?.focus();
    else form.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled, #confirm-import')?.focus();
  }
  return (
    <form ref={form} className="grid gap-5" noValidate aria-labelledby="review-title" onSubmit={event => {
      event.preventDefault();
      if (!ready || !draft.confirmed) {
        focusIssue();
        return;
      }
      if (replace && !window.confirm("Replace all current manual workloads with the reviewed workloads?")) return;
      if (!onImport(draft, replace)) setNotice("Import failed. Check the workloads and try again.");
    }}>
      <div>
        <h2 id="review-title" ref={heading} tabIndex={-1} className="text-xl font-semibold">
          Review extracted workloads ({draft.items.length})
        </h2>
        <p className="hint mt-1">Check every value, especially AI-inferred fields. Labels show the original source.
          Going back discards this review. Imported fields follow your browser’s autosave settings.</p>
      </div>
      {draft.items.map(({ row, original, initial }, index) => (
        <div key={row.id} className="min-w-0">
          {!!original.warnings.length && <ul aria-label={"Workload " + (index + 1) + " extraction warnings"} className="warning mb-2 list-inside list-disc">
            {original.warnings.map((warning, i) => <li key={i}>{warning.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ")}</li>)}
          </ul>}
          {original.values.model && !initial.model && <p className="warning mb-2">
            Extracted model {original.values.model} needs manual selection. Check the provider and any required opt-in.
          </p>}
          <WorkloadRow row={{ ...row, id: "ai-" + row.id }} number={index + 1} options={options}
            errors={errors[index]} review edit={(...change) => setDraft(editReview(draft, index, change))}
            source={key => <span className="block text-xs font-medium text-violet-800">
              {labels[original.provenance[key]]}{initial[key] !== row[key] && " · Edited"}
            </span>} />
        </div>
      ))}
      <div className="card grid gap-4">
        <label className="field">Import method
          <select id="import-mode" value={replace ? "replace" : "append"} onChange={event => {
            setReplace(event.target.value === "replace");
            setDraft({ ...draft, confirmed: false });
          }}>
            <option value="append">Append to current workloads ({count})</option>
            <option value="replace">Replace current workloads</option>
          </select>
        </label>
        <p role="status" className="hint">{overflow ? "Appending exceeds the " + maxWorkloads +
          " workload limit. Replace or reduce the manual list." : !result.success ?
          "Complete the highlighted fields before importing." : "Ready for your confirmation."}</p>
        {!result.success && !overflow && <button type="button" className="check justify-self-start"
          onClick={focusIssue}>Go to first incomplete field</button>}
        <label className="opt-in">
          <input id="confirm-import" type="checkbox" disabled={!ready} checked={draft.confirmed}
            onChange={event => setDraft({ ...draft, confirmed: event.target.checked })} />
          I reviewed every workload, including the inferred values and quality requirements.
        </label>
        {notice && <p role="alert" className="warning">{notice}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="check" onClick={() => {
            setDraft(null);
            setReplace(false);
            setNotice("");
            requestAnimationFrame(() => document.getElementById("description")?.focus());
          }}>Edit description</button>
          <button className={primary} type="submit" disabled={!ready || !draft.confirmed}>Import workloads</button>
        </div>
      </div>
    </form>
  );
}
