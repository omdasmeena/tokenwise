"use client";

import { Icon } from "./Icon";

export function Guide() {
  return (
    <details className="relative" onKeyDown={event => {
      if (event.key === "Escape" && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}>
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
        <Icon name="help" /> How it works
      </summary>
      <div className="guide">
        Enter monthly requests and average input and output tokens for each workload.
        Choose a quality requirement, then calculate your baseline. Review pricing sources
        and assumptions before trying a change. Catalog rates can change and savings are estimates.
        Drafts save locally in this browser when storage is available.
      </div>
    </details>
  );
}
