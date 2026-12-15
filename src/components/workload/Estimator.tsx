"use client";

import { useLayoutEffect, useRef } from "react";
import type { ModelOption } from "@/contracts/workload";
import { maxWorkloads, useWorkloadDraft } from "@/hooks/useWorkloadDraft";
import { WorkloadRow } from "./WorkloadRow";
import { Icon } from "@/components/ui/Icon";

export function Estimator({ options }: { options: ModelOption[] }) {
  const { rows, add, edit, remove } = useWorkloadDraft(options);
  const previous = useRef(rows);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = rows;
    if (before.length === rows.length) return;

    const removedAt = before.findIndex(old => !rows.some(row => row.id === old.id));
    const target = rows.length > before.length
      ? rows.find(row => !before.some(old => old.id === row.id))
      : rows[removedAt] ?? rows[removedAt - 1];
    if (target) document.getElementById(target.id)?.focus();
  }, [rows]);

  return (
    <form aria-labelledby="manual" onSubmit={event => event.preventDefault()}>
      <div className="intake">
        <h2 id="manual"><Icon name="manual" /> Manual input</h2>
        <button type="button" disabled>
          <Icon name="sparkle" /> AI intake <span>Coming soon</span>
        </button>
      </div>
      <div className="grid gap-5">
        {rows.map((row, index) => (
          <WorkloadRow key={row.id} row={row} number={index + 1} options={options} edit={edit(row.id)}
            remove={rows.length === 1 ? undefined : () => remove(row.id)} />
        ))}
      </div>
      <div className="actions">
        <button type="button" className="add" disabled={rows.length >= maxWorkloads}
          onClick={add}>
          <Icon name="plus" />{rows.length >= maxWorkloads ? `${maxWorkloads} workload limit reached` : "Add workload"}
        </button>
        <div className="flex flex-col items-center gap-2 sm:items-end">
          <button type="button" className="calculate" disabled aria-describedby="engine-note">
            Calculate savings <Icon name="arrow" />
          </button>
          <p className="hint" id="engine-note">Coming soon with the cost engine</p>
        </div>
      </div>
      <p className="hint mt-6 flex items-center justify-center gap-2" role="status" aria-atomic="true">
        <Icon name="lock" size={14} /> {rows.length} {rows.length === 1 ? "workload" : "workloads"} · Reloading clears your entries
      </p>
    </form>
  );
}
