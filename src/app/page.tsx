import { Estimator } from "@/components/workload/Estimator";
import { Icon } from "@/components/ui/Icon";
import type { ModelOption } from "@/contracts/workload";
import { isModelAvailable } from "@/domain/catalog/eligibility";
import { models } from "@/domain/catalog/models";
import { cachePolicies, hasRate, pricedModes, prices } from "@/domain/catalog/prices";

const options: ModelOption[] = Object.values(models)
  .filter(model => isModelAvailable(model.id, true))
  .map(model => {
    const warnings: string[] = [];
    if (model.maxOutput === null) warnings.push("The maximum output is unverified, so a quote is unavailable.");
    if (!pricedModes(model.id).includes("standard")) warnings.push("Standard pricing is unverified.");
    if (prices[model.id].bands.some(b => b.period === "peak"))
      warnings.push("Rates vary by time of day. Without a schedule, costs will be shown as a range.");
    const policy = cachePolicies[model.provider];
    const standard = prices[model.id].bands.filter(band => band.mode === "standard");
    if (model.cache === "unsupported") {
      warnings.push("This model does not support discounted cache reads.");
    } else {
      const missing: string[] = [];
      if (model.cache === "unverified") missing.push("model support");
      if (policy.minimum === null) missing.push("minimum prefix length");
      if (!standard.length || standard.some(b => !hasRate(b.hit))) missing.push("read rates");
      if (policy.write === "unverified" || (policy.write === "explicit" &&
          standard.some(b => !Object.values(b.writes).length ||
            Object.values(b.writes).some(rate => !hasRate(rate))))) missing.push("write rates");
      if (policy.storage === "unverified" ||
          (typeof policy.storage === "object" && !hasRate(policy.storage.rate))) missing.push("storage rates");
      if (missing.length) warnings.push("Cache details still unverified: " + missing.join(", ") + ".");
      if (policy.minimum !== null) {
        const writes = policy.write === "explicit" ? " Cache writes cost extra." : "";
        warnings.push("Caching requires at least " + policy.minimum.toLocaleString("en-US") +
          " matching prefix tokens." + writes + " Savings depend on actual reuse.");
      }
      if (policy.write === "unsupported") warnings.push("Cache writes are unsupported.");
      if (policy.storage === "unsupported") warnings.push("Cache storage is unsupported.");
    }

    if (model.batch === "unsupported") {
      warnings.push("Batch processing is unsupported for this model.");
    } else {
      if (model.batch === "unverified") warnings.push("Batch eligibility is unverified.");
      if (!pricedModes(model.id).includes("batch")) warnings.push("Batch pricing is unverified.");
      if (model.batch === "supported" && prices[model.id].bands.some(b =>
        b.mode === "batch" && b.hit.status === "unsupported"))
        warnings.push("Batch and cache discounts cannot be combined.");
    }
    return {
      id: model.id, provider: model.provider, name: model.name,
      alternative: !isModelAvailable(model.id), warnings,
    };
  });

function Wave() {
  return (
    <svg aria-hidden="true" viewBox="0 0 480 144" className="wave">
      <defs>
        <linearGradient id="ink">
          <stop stopColor="#6456ee" stopOpacity="0" />
          <stop offset=".47" stopColor="#7360ec" />
          <stop offset=".8" stopColor="#9b90fe" />
          <stop offset="1" stopColor="#8272ea" stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: 22 }, (_, n) => (
        <path key={n} fill="none" stroke="url(#ink)" strokeWidth=".9"
          d={`M0 ${110-n*2} C140 ${170-n*5} 165 ${-85+n*9} 290 ${58+n*2} S425 ${99-n*5} 480 ${15+n*2}`} />
      ))}
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="shell flex h-17 items-center justify-between">
          <div className="flex items-center gap-2.5 text-[21px] font-bold tracking-tight">
            <span className="brand"><Icon name="layers" size={24} /></span>TokenWise
          </div>
          <details className="relative">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
              <Icon name="help" /> How it works
            </summary>
            <div className="guide">
              Enter one workload for each model and usage pattern. Use monthly request totals
              and average token counts from your provider. You can edit multiple workloads
              here. Calculate your monthly baseline at standard rates. Drafts save locally in this browser when storage is available.
            </div>
          </details>
        </div>
      </header>
      <main className="shell pb-12">
        <div className="hero">
          <Wave />
          <h1 className="relative text-3xl font-semibold tracking-[-0.045em] sm:text-[40px]">LLM cost optimizer</h1>
          <p className="relative mt-2 text-slate-600">Estimate your monthly API costs at standard rates.</p>
        </div>
        <Estimator options={options} />
      </main>
    </>
  );
}
