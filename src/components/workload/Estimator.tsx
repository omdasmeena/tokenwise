"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { maxWorkloads, type ModelOption, type WorkloadDraft } from "@/contracts/workload";
import { validateWorkloads } from "@/contracts/workloadSchema";
import { useWorkloadDraft } from "@/hooks/useWorkloadDraft";
import { WorkloadRow } from "./WorkloadRow";
import { Icon } from "@/components/ui/Icon";

const fieldNames: Record<keyof WorkloadDraft, string> = {
  id: "ID", name: "Name", provider: "Provider", model: "Model",
  allowAlternative: "Provider opt-in", monthlyRequests: "Monthly requests",
  inputTokens: "Input tokens", outputTokens: "Output tokens", task: "Task",
  quality: "Quality", repeatedPrefix: "Repeated prefix", batchEligible: "Batch eligibility",
};

export function Estimator({ options }: { options: ModelOption[] }) {
  const { rows, add, edit, remove, status, warning, reset, retry, replace } = useWorkloadDraft(options);
  const [review, setReview] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const previous = useRef(rows);
  const initialized = useRef(false);
  const ready = status !== "loading";
  const { result, errors, collection } = validateWorkloads(rows);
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
    if (before.length === rows.length) return;

    const removedAt = before.findIndex(old => !rows.some(row => row.id === old.id));
    const target = rows.length > before.length
      ? rows.find(row => !before.some(old => old.id === row.id))
      : rows[removedAt] ?? rows[removedAt - 1];
    if (target) document.getElementById(target.id)?.focus();
  }, [rows, ready]);

  return (
    <form aria-labelledby="manual" noValidate onSubmit={event => {
      event.preventDefault();
      setReview(true);
      requestAnimationFrame(() => summary.current?.focus());
    }}>
      <div className="intake">
        <h2 id="manual"><Icon name="manual" /> Manual input</h2>
        <button type="button" disabled>
          <Icon name="sparkle" /> AI intake <span>Coming soon</span>
        </button>
      </div>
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
              if (window.confirm("Replace the saved TokenWise draft with the workloads shown here?")) replace();
            }}>Replace saved draft</button>
          </> : <button type="button" onClick={retry}>Retry saving</button>}
        </div>}
        {review && <div className="review" tabIndex={-1} ref={summary}>
          <p>{result.success ? "Input checks passed. Model restrictions may still prevent a quote."
            : "Check your workloads (" + (issues.length + collection.length) + ")"}</p>
          {collection.map((message, index) => <p key={index}>{message}</p>)}
          {issues.map(issue => <a key={issue.key} href={"#" + issue.id}>{issue.label}</a>)}
        </div>}
        <div className="grid gap-5">
          {rows.map((row, index) => (
            <WorkloadRow key={row.id} row={row} errors={errors[index]} review={review} number={index + 1} options={options} edit={edit(row.id)}
              remove={rows.length === 1 ? undefined : () => remove(row.id)} />
          ))}
        </div>
        <div className="actions">
          <button type="button" className="add" disabled={rows.length >= maxWorkloads}
            onClick={add}>
            <Icon name="plus" />{rows.length >= maxWorkloads ? `${maxWorkloads} workload limit reached` : "Add workload"}
          </button>
          <button className="check" id="review" type="submit">Check inputs</button>
          <div className="flex flex-col items-center gap-2 sm:items-end">
            <button type="button" className="calculate" disabled aria-describedby="engine-note">
              Calculate savings <Icon name="arrow" />
            </button>
            <p className="hint" id="engine-note">Coming soon with the cost engine</p>
          </div>
        </div>
      </fieldset>
      <p className="hint mt-6 text-center">Drafts stay in this browser. Reset workloads before leaving a shared device.</p>
    </form>
  );
}
