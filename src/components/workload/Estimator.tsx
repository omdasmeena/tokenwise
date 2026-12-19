"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { maxWorkloads, type ModelOption, type WorkloadDraft } from "@/contracts/workload";
import { validateWorkloads } from "@/contracts/workloadSchema";
import { useWorkloadDraft } from "@/hooks/useWorkloadDraft";
import { RevokeReport } from "@/components/conversion/RevokeReport";
import { Intake } from "./Intake";
import { WorkloadRow } from "./WorkloadRow";
import { Icon } from "@/components/ui/Icon";

import { estimate as optimize, type Estimate } from "@/domain/cost/estimate";
import { Assumptions, OptimizationResults, readReviews } from "./Optimization";
import { currentResult } from "@/lib/dashboard";

const ResultsDashboard = dynamic(
  () => import("@/components/results/Dashboard").then(module => module.ResultsDashboard),
  { loading: () => <p role="status">Loading cost dashboard...</p> },
);
const BaselineResults = dynamic(() => import("./BaselineResults").then(module => module.BaselineResults));

const fieldNames: Record<keyof WorkloadDraft, string> = {
  id: "ID", name: "Name", provider: "Provider", model: "Model",
  allowAlternative: "Provider opt-in", monthlyRequests: "Monthly requests",
  inputTokens: "Input tokens", outputTokens: "Output tokens", task: "Task",
  quality: "Quality", repeatedPrefix: "Repeated prefix", batchEligible: "Batch eligibility",
};

export function Estimator({ options }: { options: ModelOption[] }) {
  const { rows, add, edit, remove, status, warning, reset, retry, replace, importReviewed } = useWorkloadDraft(options);
  const [ai, setAi] = useState(false);
  const imported = useRef<string | null>(null);
  const [review, setReview] = useState(false);
  type Outcome = { rows: typeof rows } & ({ report: Estimate; reviews: ReturnType<typeof readReviews> } | { error: string });
  const [estimate, setEstimate] = useState<Outcome | null>(null);
  // Draft edits and resets replace the array. Discard the obsolete outcome
  // during render so reverting an edit cannot resurrect a previous estimate.
  const visible = currentResult(estimate, rows);
  if (estimate && !visible) setEstimate(null);

  useLayoutEffect(() => {
    if (estimate && estimate.rows === rows && "error" in estimate)
      document.getElementById("calculation-error")?.focus();
  }, [estimate, rows]);

  const [revision, setRevision] = useState(0);
  function calculate(event: React.MouseEvent<HTMLButtonElement>) {
    try {
      // Read UTC at click time. Future server reports must establish or
      // validate their own date independently of the browser clock.
      const date = new Date().toISOString().slice(0, 10);
      const form = event.currentTarget.form;
      if (!form) throw new Error("Missing estimator form");
      setRevision(value => value + 1);
      const reviews = readReviews(form, rows);
      const report = optimize(rows, date, reviews);
      setEstimate(report.status === "invalid" ? { rows, error: report.message } : { rows, report, reviews });
    } catch (error) {
      if (process.env.NODE_ENV === "development") console.error("Baseline calculation failed", error);
      setEstimate({ rows, error: "Calculation failed. Your inputs are unchanged. Retry Calculate baseline cost." });
    }
  }

  const summary = useRef<HTMLDivElement>(null);
  const previous = useRef(rows);
  const initialized = useRef(false);
  const ready = status !== "loading";
  const { result, errors, collection } = useMemo(() => validateWorkloads(rows), [rows]);
  const issues = errors.flatMap((fields, index) => Object.entries(fields).map(([key, message]) => {
    const row = rows[index];
    const field = key as keyof WorkloadDraft;
    const unavailable = field === "id" ||
      (field === "allowAlternative" && !options.some(o => o.alternative)) ||
      (field === "provider" && !options.some(o => row.allowAlternative || !o.alternative)) ||
      (field === "model" && !options.some(o => o.provider === row.provider &&
        (row.allowAlternative || !o.alternative)));
    return {
      key: index + "-" + field,
      id: unavailable ? row.id : row.id + "-" + field,
      label: "Workload " + (index + 1) + " · " + fieldNames[field] + " — " + message,
    };
  }));

  function clear() {
    if (!window.confirm("Clear all TokenWise workloads in this browser, including unsaved edits?")) return;
    if (!reset()) return;
    setEstimate(null);
    setReview(false);
    document.getElementById("review")?.focus();
  }

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = rows;
    if (!initialized.current) {
      initialized.current = ready;
      return;
    }
    if (imported.current) {
      document.getElementById(imported.current)?.focus();
      imported.current = null;
      return;
    }
    if (before.length === rows.length) return;

    const removedAt = before.findIndex(old => !rows.some(row => row.id === old.id));
    const target = rows.length > before.length
      ? rows.find(row => !before.some(old => old.id === row.id))
      : rows[removedAt] ?? rows[removedAt - 1];
    if (target) document.getElementById(target.id)?.focus();
  }, [rows, ready]);

  return (
    <>
    <Intake ai={ai} enabled={ready} toggle={() => {
      setAi(!ai);
      if (ai) requestAnimationFrame(() => document.getElementById(rows[0].id)?.focus());
    }} options={options} count={rows.length} onImport={(draft, overwrite) => {
      const first = importReviewed(draft, overwrite);
      if (!first) return false;
      imported.current = first;
      setEstimate(null);
      setReview(false);
      setAi(false);
      return true;
    }} />
    <form hidden={ai} aria-label="Manual input" noValidate onSubmit={event => {
      event.preventDefault();
      setReview(true);
      requestAnimationFrame(() => summary.current?.focus());
    }}>
      <fieldset disabled={!ready} className="min-w-0">
        <legend className="sr-only">Manual workloads</legend>
        <div className="draft-bar">
          <span role="status" aria-atomic="true">
            {rows.length} {rows.length === 1 ? "workload" : "workloads"} · {{
              loading: "Checking saved drafts…", ready: "Drafts save locally in this browser",
              restored: "Restored from this browser", saved: "Saved in this browser",
              paused: "Autosave paused", failed: "Not saved",
            }[status]}
          </span>
          <button type="button" onClick={clear}>Reset workloads</button>
        </div>
        {warning && <div className="warning mb-4" role="alert">
          {warning}
          {status === "paused" ? <>
            {" "}Autosave is paused. Replacing the saved draft will discard its previous contents.
            <button type="button" onClick={() => {
              if (window.confirm("Replace the saved TokenWise draft with the workloads shown here?")) {
                setEstimate(null);
                replace();
              }
            }}>Replace saved draft</button>
          </> : <button type="button" onClick={retry}>Retry saving</button>}
        </div>}
        {review && <div className="review" role="group" aria-labelledby="input-summary" tabIndex={-1} ref={summary}>
          <p id="input-summary">{result.success ? "Input checks passed. Model restrictions may still prevent a quote."
            : "Check your workloads (" + (issues.length + collection.length) + ")"}</p>
          {collection.map((message, index) => <p key={index}>{message}</p>)}
          {issues.map(issue => <a key={issue.key} href={"#" + issue.id}>{issue.label}</a>)}
        </div>}
        <div className="grid gap-5">
          {rows.map((row, index) => (
            <div key={row.id} className="grid min-w-0 gap-2">
              <WorkloadRow row={row} errors={errors[index]} review={review} number={index + 1} options={options} edit={edit(row.id)}
                remove={rows.length === 1 ? undefined : () => remove(row.id)} />
              <Assumptions key={JSON.stringify([row.task, row.provider, row.model, row.quality,
                row.allowAlternative, row.monthlyRequests, row.inputTokens, row.outputTokens,
                row.batchEligible, row.repeatedPrefix])}
                row={row} number={index + 1} invalidate={() => setEstimate(null)} />
            </div>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="add" disabled={rows.length >= maxWorkloads}
            onClick={add}>
            <Icon name="plus" />{rows.length >= maxWorkloads ? `${maxWorkloads} workload limit reached` : "Add workload"}
          </button>
          <button className="check" id="review" type="submit">Check inputs</button>
          <div className="flex flex-col items-center gap-2 sm:items-end">
            <button type="button" className="calculate enabled:bg-violet-700! enabled:text-white! enabled:hover:bg-violet-800!" onClick={calculate} disabled={!ready || !result.success} aria-describedby="engine-note">
              Calculate baseline cost <Icon name="arrow" />
            </button>
            <p className="hint" id="engine-note">{result.success ? "Includes optimization estimates below" : "Complete all workloads to calculate"}</p>
          </div>
        </div>
      </fieldset>
    </form>
    <div hidden={ai}>
      {visible && ("report" in visible ? <>
        <ResultsDashboard key={revision} result={visible.report} context={{ workloads: visible.rows, reviews: visible.reviews }} />
        <details className="card mt-4">
          <summary className="cursor-pointer font-semibold text-violet-800">Usage, rates and baseline calculations</summary>
          <BaselineResults report={visible.report.report} />
        </details>
        <details className="card mt-4">
          <summary className="cursor-pointer font-semibold text-violet-800">Plan details, quality evidence and conditional trials</summary>
          <OptimizationResults result={visible.report} />
        </details>
      </> :
        <p id="calculation-error" className="warning mt-4" role="alert" tabIndex={-1}>{visible.error}</p>)}
      <p className="hint mt-6 text-center">Drafts stay in this browser. Reset workloads before leaving a shared device.</p>
    </div>
    <RevokeReport />
    </>
  );
}
