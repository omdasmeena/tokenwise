import { useState } from "react";
import type { FieldErrors } from "@/contracts/workloadSchema";
import { isPercentage, qualities, type ModelOption, type EditableWorkload as DraftRow } from "@/contracts/workload";
import { tasks } from "@/domain/catalog/types";
import type { Edit } from "@/hooks/useWorkloadDraft";
import { Icon } from "@/components/ui/Icon";

type Props = {
  row: DraftRow;
  errors: FieldErrors;
  review: boolean;
  number: number;
  options: ModelOption[];
  edit: Edit;
  source?: (key: keyof Omit<DraftRow, "id" | "allowAlternative">) => React.ReactNode;
  remove?: () => void;
};

// Both controls use tenths of a percentage point. Do not round partial edits.
const percentageStep = 0.1;

function Percentage({ row, title, field, label, hint, edit, error, touch, source }: Pick<Props, "row" | "edit" | "source"> & {
  error?: string; touch: () => void;
  title: string; field: "repeatedPrefix" | "batchEligible"; label: string; hint: string;
}) {
  const id = row.id + "-" + field;
  const value = row[field];
  const valid = isPercentage(value);
  const progress = valid ? Number(value) : 0;
  const description = id + "-hint" + (error ? " " + id + "-error" : "");
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id}>{label}<span className="sr-only"> percentage for {title}</span>{source?.(field)}</label>
        <div className="percent">
          <input id={id} type="text" inputMode="decimal" required
            aria-describedby={description} aria-invalid={!!error} value={value}
            onBlur={touch}
            onChange={event => edit(field, event.target.value)} />
          <span aria-hidden="true">%</span>
        </div>
      </div>
      <input type="range" min="0" max="100" step={percentageStep}
        aria-label={title + " " + label + " percentage"}
        aria-valuetext={valid ? progress + "%" : "No valid percentage. Adjust the slider to replace the entry."}
        aria-describedby={description} value={progress}
        style={{ "--progress": progress + "%" } as React.CSSProperties}
        onKeyDown={event => {
          if (!valid && (event.key === "Home" || event.key === "ArrowLeft" || event.key === "ArrowDown"))
            edit(field, "0");
        }}
        onPointerUp={event => {
          if (!valid) edit(field, event.currentTarget.value);
        }}
        onChange={event => edit(field, event.target.value)} />
      {error && <p className="text-sm text-red-800" id={id + "-error"}>
        {error}
      </p>}
      <p className="hint" id={id + "-hint"}>{hint}</p>
    </div>
  );
}

const volumes = [
  ["monthlyRequests", "Monthly requests", "100,000"],
  ["inputTokens", "Avg. input tokens", "1,500"],
  ["outputTokens", "Avg. output tokens", "500"],
] as const;

export function WorkloadRow({ row, number, options, edit, remove, errors, review, source }: Props) {
  const [touched, setTouched] = useState<Partial<Record<keyof DraftRow, boolean>>>({});
  function touch(key: keyof DraftRow) {
    setTouched(current => ({ ...current, [key]: true }));
  }
  function message(key: keyof DraftRow) {
    return review || touched[key] ? errors[key] : undefined;
  }
  function control(key: keyof DraftRow) {
    const id = row.id + "-" + key;
    return {
      id, onBlur: () => touch(key), "aria-invalid": !!message(key),
      "aria-describedby": message(key) ? id + "-error" : undefined,
    };
  }
  function errorFor(key: keyof DraftRow) {
    return message(key) && <span id={row.id + "-" + key + "-error"} className="field-error">
      {message(key)}
    </span>;
  }

  const available = options.filter(o => row.allowAlternative || !o.alternative);
  const providers = [...new Set(available.map(o => o.provider))];
  const choices = available.filter(o => o.provider === row.provider);
  const selected = choices.find(o => o.id === row.model);
  const title = "Workload " + String(number).padStart(2, "0");

  const suffix = <span className="sr-only"> for {title}</span>;

  function changeSelection(field: "provider" | "model" | "task" | "quality", value: string) {
    switch (field) {
      case "provider": {
        const provider = providers.find(p => p === value);
        if (provider) edit("provider", provider);
        break;
      }
      case "model": {
        const model = choices.find(m => m.id === value);
        if (model || value === "") edit("model", model?.id ?? "");
        break;
      }
      case "task": {
        const task = tasks.find(t => t === value);
        if (task) edit("task", task);
        break;
      }
      case "quality": {
        const quality = qualities.find(q => q === value);
        if (quality) edit("quality", quality);
      }
    }
  }

  function select(field: "provider" | "model" | "task" | "quality", label: string,
    items: readonly (string | ModelOption)[]) {
    return (
      <label className="field">
        <span>{label}{suffix}{source?.(field)}</span>
        <span className="picker">
          <select {...control(field)} value={row[field]} required disabled={!items.length}
            onChange={event => changeSelection(field, event.target.value)}>
            {(field === "task" || field === "quality") && !row[field] &&
              <option disabled value="">Select {label.toLowerCase()}</option>}
            {field === "provider" && !row.provider && <option disabled value="">Select a provider</option>}
            {field === "model" && <option value="">Select a model</option>}
            {items.map(item => typeof item === "string"
              ? <option key={item}>{item}</option>
              : <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <Icon name="down" size={16} />
        </span>
        {errorFor(field)}
      </label>
    );
  }

  return (
    <section className="card" aria-labelledby={row.id}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={row.id} tabIndex={-1} className="flex scroll-mt-6 items-center gap-3 text-lg font-semibold tracking-tight">
          <span className="mark"><Icon name="layers" size={19} /></span>{title}
        </h3>
        {!source && <button className="remove" type="button" disabled={!remove} onClick={remove}
          aria-label={"Remove " + title} title={remove ? "Remove workload" : "Keep at least one workload"}>
          <Icon name="trash" size={16} /> Remove
        </button>}
      </div>
      <p className="hint mt-2">All fields are required except the name and provider opt-in.</p>
      <div className="fields md:grid-cols-3">
        <label className="field">
          <span>Workload name <span className="muted">(optional)</span>{suffix}{source?.("name")}</span>
          <input {...control("name")} type="text" maxLength={100} placeholder="e.g. Support chatbot"
            value={row.name} onChange={event => edit("name", event.target.value)} />
          {errorFor("name")}
        </label>
        {select("provider", "Provider", providers)}
        {select("model", "Model", choices)}
      </div>
      {options.some(o => o.alternative) && <label className="opt-in">
        <input {...control("allowAlternative")} type="checkbox" checked={row.allowAlternative}
          onChange={event => edit("allowAlternative", event.target.checked)} />
        Include Together AI as an alternative provider{suffix}
      </label>}
      {errorFor("allowAlternative")}
      <div role="status">
        {selected && <p className="hint mt-2">Selected model: {selected.provider} / {selected.name}</p>}
        {!providers.length && <p className="warning">No production providers are available.</p>}
        {!!selected?.warnings.length && (
          <ul className="warning list-inside list-disc space-y-1">
            {selected.warnings.map(warning => <li key={warning}>{warning}</li>)}
          </ul>
        )}
      </div>
      <div className="fields md:grid-cols-3">
        {volumes.map(([key, label, example]) => (
          <label className="field" key={key}>
            <span>{label} {key !== "monthlyRequests" && <span className="muted">/ request</span>}{suffix}{source?.(key)}</span>
            <input {...control(key)} type="text" inputMode="numeric" required placeholder={"e.g. " + example}
              value={row[key]} onChange={event => edit(key, event.target.value)} />
            {errorFor(key)}
          </label>
        ))}
      </div>
      <div className="fields sm:grid-cols-2">
        {select("task", "Task type", tasks)}
        {select("quality", "Quality requirement", qualities)}
      </div>
      <div className="tuning">
        <Percentage source={source} title={title} row={row} edit={edit} field="repeatedPrefix"
          error={message("repeatedPrefix")} touch={() => touch("repeatedPrefix")} label="Repeated prefix"
          hint="Share of input tokens repeated at the start of prompts. Repetition doesn’t guarantee cache hits." />
        <Percentage source={source} title={title} row={row} edit={edit} field="batchEligible"
          error={message("batchEligible")} touch={() => touch("batchEligible")} label="Batch-eligible requests"
          hint="Share of requests that can run asynchronously and wait for a response." />
      </div>
    </section>
  );
}
