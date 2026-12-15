import type { ModelOption } from "@/contracts/workload";
import { tasks } from "@/domain/catalog/types";
import { qualities, type DraftRow, type Edit } from "@/hooks/useWorkloadDraft";
import { Icon } from "@/components/ui/Icon";

type Props = {
  row: DraftRow;
  number: number;
  options: ModelOption[];
  edit: Edit;
  remove?: () => void;
};

// Both controls use tenths of a percentage point. Do not round partial edits.
const percentageStep = 0.1;

function Percentage({ row, title, field, label, hint, edit }: Pick<Props, "row" | "edit"> & {
  title: string; field: "repeatedPrefix" | "batchEligible"; label: string; hint: string;
}) {
  const id = row.id + "-" + field;
  const value = row[field];
  const valid = /^(?:\d+(?:\.\d?)?|\.\d)$/.test(value) && Number(value) <= 100;
  const progress = valid ? Number(value) : 0;
  const error = value !== "" && !valid;
  const description = id + "-hint" + (error ? " " + id + "-error" : "");
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id}>{label}</label>
        <div className="percent">
          <input id={id} type="number" inputMode="decimal" min="0" max="100" step={percentageStep}
            aria-describedby={description} aria-invalid={error} value={value}
            onBlur={() => { if (value === "") edit(field, "0"); }}
            onChange={event => edit(field, event.target.value)} />
          <span aria-hidden="true">%</span>
        </div>
      </div>
      <input type="range" min="0" max="100" step={percentageStep}
        aria-label={title + " " + label + " percentage"} disabled={!valid}
        aria-valuetext={valid ? progress + "%" : "Enter a valid percentage"}
        aria-describedby={description} value={progress}
        style={{ "--progress": progress + "%" } as React.CSSProperties}
        onChange={event => edit(field, event.target.value)} />
      {error && <p className="text-sm text-red-800" id={id + "-error"}>
        Enter 0 to 100 with at most one decimal place.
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

export function WorkloadRow({ row, number, options, edit, remove }: Props) {
  const available = options.filter(o => row.allowAlternative || !o.alternative);
  const providers = [...new Set(available.map(o => o.provider))];
  const choices = available.filter(o => o.provider === row.provider);
  const selected = choices.find(o => o.id === row.model);
  const title = "Workload " + String(number).padStart(2, "0");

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
        {label}
        <span className="picker">
          <select value={row[field]} required disabled={!items.length}
            onChange={event => changeSelection(field, event.target.value)}>
            {field === "provider" && !row.provider && <option disabled value="">Select a provider</option>}
            {field === "model" && <option value="">Select a model</option>}
            {items.map(item => typeof item === "string"
              ? <option key={item}>{item}</option>
              : <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <Icon name="down" size={16} />
        </span>
      </label>
    );
  }

  return (
    <section className="card" aria-labelledby={row.id}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={row.id} tabIndex={-1} className="flex scroll-mt-6 items-center gap-3 text-lg font-semibold tracking-tight">
          <span className="mark"><Icon name="layers" size={19} /></span>{title}
        </h3>
        <button className="remove" type="button" disabled={!remove} onClick={remove}
          aria-label={"Remove " + title} title={remove ? "Remove workload" : "Keep at least one workload"}>
          <Icon name="trash" size={16} /> Remove
        </button>
      </div>
      <div className="fields md:grid-cols-3">
        <label className="field">
          <span>Workload name <span className="muted">(optional)</span></span>
          <input id={row.id + "-name"} type="text" maxLength={100} placeholder="e.g. Support chatbot"
            value={row.name} onChange={event => edit("name", event.target.value)} />
        </label>
        {select("provider", "Provider", providers)}
        {select("model", "Model", choices)}
      </div>
      {options.some(o => o.alternative) && <label className="opt-in">
        <input type="checkbox" checked={row.allowAlternative}
          onChange={event => edit("allowAlternative", event.target.checked)} />
        Include Together AI as an alternative provider
      </label>}
      <div role="status">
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
            <span>{label} {key !== "monthlyRequests" && <span className="muted">/ request</span>}</span>
            <input type="number" inputMode="numeric" min={key === "monthlyRequests" ? 1 : 0}
              max={Number.MAX_SAFE_INTEGER} step={1} required placeholder={"e.g. " + example}
              value={row[key]} onChange={event => edit(key, event.target.value)} />
          </label>
        ))}
      </div>
      <div className="fields sm:grid-cols-2">
        {select("task", "Task type", tasks)}
        {select("quality", "Quality requirement", qualities)}
      </div>
      <div className="tuning">
        <Percentage title={title} row={row} edit={edit} field="repeatedPrefix" label="Repeated prefix"
          hint="Share of input tokens repeated at the start of prompts. Repetition doesn’t guarantee cache hits." />
        <Percentage title={title} row={row} edit={edit} field="batchEligible" label="Batch-eligible requests"
          hint="Share of requests that can run asynchronously and wait for a response." />
      </div>
    </section>
  );
}
