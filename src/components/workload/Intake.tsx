import { useEffect, useRef, useState } from "react";
import { intakeRequest } from "@/contracts/intake";
import { maxWorkloads, type ModelOption } from "@/contracts/workload";
import { validateWorkloads } from "@/contracts/workloadSchema";
import { Icon } from "@/components/ui/Icon";
import type { IntakeFailure } from "@/lib/intakeFailure";
import { beginIntake, editReview, requestIntake, type IntakeReview } from "@/lib/intakeReview";
import { WorkloadRow } from "./WorkloadRow";

type Props = {
  ai: boolean;
  enabled: boolean;
  toggle: () => void;
  options: ModelOption[];
  count: number;
  onImport: (review: IntakeReview, replace: boolean) => boolean;
};

const limit = intakeRequest.shape.description.maxLength ?? 2000;
const primary = "min-h-11 rounded-lg bg-violet-700 px-5 py-2 text-sm font-semibold text-white enabled:cursor-pointer enabled:hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-600";
const labels = { explicit: "Explicit", inferred: "AI-inferred", missing: "Missing" };

export function Intake({ ai, enabled, toggle, options, count, onImport }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<IntakeFailure | null>(null);
  const [waiting, setWaiting] = useState(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<IntakeReview | null>(null);
  const [replace, setReplace] = useState(false);
  const active = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewing = !!draft;

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);
  useEffect(() => {
    if (!ai) return;
    if (reviewing) heading.current?.focus();
    else if (problem && problem.action !== "edit") feedback.current?.focus();
    else document.getElementById("description")?.focus();
  }, [ai, reviewing, problem]);

  useEffect(() => {
    if (!waiting || !problem?.retryAt) return;
    const until = problem.retryAt;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      const left = until - Date.now();
      if (left <= 0) setWaiting(false);
      else timer = setTimeout(check, Math.min(left, 2_147_483_647));
    }
    timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [problem, waiting]);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setNotice("Request cancelled. Your description is still here.");
  }

  function switchMode() {
    if (active.current) cancel();
    if (draft) setDraft({ ...draft, confirmed: false });
    toggle();
  }

  async function extract() {
    if (waiting || problem?.action === "manual" || problem?.action === "edit") return;
    if (!intakeRequest.safeParse({ description: text }).success) {
      setProblem({ action: "edit", message: text.trim()
        ? "Shorten the description to " + limit + " characters." : "Describe at least one workload." });
      return;
    }
    const controller = beginIntake(active);
    if (!controller) return;
    setBusy(true);
    setNotice("");
    setProblem(null);
    try {
      const result = await requestIntake(text, options, controller.signal);
      if (controller.signal.aborted) return;
      if ("items" in result) setDraft(result);
      else {
        setWaiting(result.action === "retry" && !!result.retryAt);
        setProblem(result);
      }
    } catch {
      if (!controller.signal.aborted) setProblem({ action: "manual", message: "Extraction failed. Use manual input." });
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  const header = (
    <div className="intake">
      <h2 id={ai ? "ai-title" : "manual"}>
        <Icon name={ai ? "sparkle" : "manual"} /> {ai ? "AI intake" : "Manual input"}
      </h2>
      <button type="button" disabled={!enabled} onClick={switchMode}>
        <Icon name={ai ? "manual" : "sparkle"} /> {ai ? "Back to manual" : "AI intake"}
      </button>
    </div>
  );
  if (!ai) return header;
  if (!draft) return (
    <>{header}
    <form noValidate className="card grid gap-4" aria-labelledby="ai-title" onSubmit={event => {
      event.preventDefault();
      void extract();
    }}>
      <div>
        <label htmlFor="description">Describe your workloads (required)</label>
        <p id="privacy" className="hint mt-1">Include models, monthly requests and average tokens per request.
          Leave out confidential information and credentials. Descriptions may be sent to Gemini.</p>
      </div>
      <textarea id="description" required rows={5} maxLength={limit} value={text}
        aria-invalid={problem?.action === "edit"}
        aria-describedby={problem?.action === "edit" ? "privacy length intake-feedback" : "privacy length"} autoComplete="off"
        className="w-full min-w-0 resize-y rounded-lg border border-slate-500 p-3 text-base"
        placeholder="Our support chatbot uses GPT-6.3 Astra for 100k requests a month, averaging 1,000 input and 250 output tokens."
        onChange={event => {
          if (active.current) cancel();
          else setNotice("");
          if (!waiting && problem?.action !== "manual") setProblem(null);
          setText(event.target.value);
        }} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span id="length" className="hint">{text.length} / {limit} characters</span>
        {busy ? <button type="button" className="check" onClick={() => {
          cancel();
          document.getElementById("description")?.focus();
        }}>Cancel request</button>
          : problem?.action !== "manual" && <button className={primary}
            disabled={waiting || problem?.action === "edit"} type="submit">
            {problem?.action === "retry" ? "Retry extraction" : "Extract workloads"}
          </button>}
      </div>
      <p className="hint" role="status">{busy ? "Extracting workloads…" : notice ||
        (waiting ? "Please wait. Retry will unlock automatically." :
          !problem ? "AI intake is currently unavailable. Manual estimation works without AI." : "")}</p>
      {problem && <p id="intake-feedback" ref={feedback} tabIndex={-1}
        className="warning" role={problem.action === "edit" ? "alert" : undefined}>
        {problem.message}
      </p>}
      <button type="button" className="check min-h-11 justify-self-start" onClick={switchMode}>
        Use manual input
      </button>
    </form>
    </>
  );

  const { errors, result } = validateWorkloads(draft.items.map(item => item.row));
  const overflow = !replace && count + draft.items.length > maxWorkloads;
  const ready = result.success && !overflow;
  function focusIssue() {
    if (overflow) document.getElementById("import-mode")?.focus();
    else form.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled, #confirm-import')?.focus();
  }
  return (
    <>{header}
    <form ref={form} className="grid gap-5" noValidate aria-labelledby="review-title" onSubmit={event => {
      event.preventDefault();
      if (!ready || !draft.confirmed) {
        focusIssue();
        return;
      }
      if (replace && !window.confirm("Replace all current manual workloads with the reviewed workloads?")) return;
      if (onImport(draft, replace)) {
        setDraft(null);
        setText("");
        setReplace(false);
        setNotice("");
      } else setNotice("Import failed. Check the workloads and try again.");
    }}>
      <div>
        <h2 id="review-title" ref={heading} tabIndex={-1} className="text-xl font-semibold">
          Review extracted workloads ({draft.items.length})
        </h2>
        <p className="hint mt-1">Check every value, especially AI-inferred fields. Labels show the original source.
          Switching to manual input keeps this review in memory. Editing the description discards it. Imported fields follow your browser’s autosave settings.</p>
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
    </>
  );
}
