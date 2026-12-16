import { Bar, BarChart, CartesianGrid, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Decimal } from "@/domain/catalog/types";

export type Mark = {
  label: string; start?: Decimal; end: Decimal; text: string; fill: string;
};

export default function Plot({ marks, kind }: {
  marks: Mark[]; kind: "comparison" | "waterfall" | "mix";
}) {
  // Coordinates alone use floats. Avoid plotting collapsed intervals as zero.
  const max = Math.max(...marks.flatMap(m => [Number(m.start ?? 0), Number(m.end)]));
  if (!max) return <p className="hint my-5">No expenditure in this scenario.</p>;
  const data = marks.map((m, index) => {
    const a = Number(m.start ?? 0) / max;
    const b = Number(m.end) / max;
    return { ...m, index: kind === "comparison" ? ["Current", "Qualified", "Final"][index] : String(index + 1), span: [Math.min(a, b), Math.max(a, b)], value: b };
  });
  if (!Number.isFinite(max) || data.some(m => (m.start ?? "0") !== m.end && m.span[1] - m.span[0] < 0.003))
    return <p className="hint my-5">See exact amounts below. Some differences are too small to plot to scale.</p>;

  const tip = <Tooltip cursor={{ fill: "#ede9fe" }} isAnimationActive={false}
    content={({ active, payload }) => {
      const item = payload?.[0]?.payload;
      if (!active || !item) return null;
      return <div className="max-w-44 rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-sm">
        {item.label}<br /><strong>{item.text}</strong>
      </div>;
    }} />;
  return <div aria-hidden="true" className="min-w-0" style={{ height: 204 }}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      {kind === "mix" ? <PieChart accessibilityLayer={false}>
        <Pie data={data} dataKey="value" nameKey="label" innerRadius="59%" outerRadius="98%"
          startAngle={90} endAngle={-270} isAnimationActive={false} />
        {tip}
      </PieChart> : <BarChart data={data} accessibilityLayer={false} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="index" tickLine={false} axisLine={false} interval={0} tick={{ fill: "#475569", fontSize: 12 }} />
        <YAxis hide domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} />
        {tip}
        {kind === "waterfall" && data.slice(0, -1).map((m, index) =>
          <ReferenceLine key={m.index} stroke="#64748b" strokeDasharray="4 3" segment={[
            { x: m.index, y: m.value }, { x: data[index + 1].index, y: m.value },
          ]} />)}
        <Bar dataKey="span" maxBarSize={76} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer>
  </div>;
}
