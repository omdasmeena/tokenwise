import { ImageResponse } from "next/og";
import { loadReport } from "@/server/reports/handler";
import { alt, size, socialSummary, title } from "@/server/reports/social";

export { alt, size };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  "X-Robots-Tag": "noindex, noarchive",
  "Referrer-Policy": "no-referrer",
};
const row = { display: "flex", alignItems: "center", justifyContent: "space-between" } as const;
const metrics = [
  ["baseline", "Baseline spend"],
  ["optimized", "Optimized spend"],
  ["saved", "Potential savings"],
  ["extra", "Extra if committed*"],
] as const;

function Card({ data }: { data: ReturnType<typeof socialSummary> }) {
  const { scenarios, coverage, evaluationDate, catalogVersion } = data;
  const width = scenarios.length === 1 ? 675 : 342;
  return <div style={{ ...size, display: "flex", flexDirection: "column", padding: "36px 54px",
    background: "linear-gradient(115deg, #20134c, #50249c)", color: "white" }}>
    <div style={{ ...row, height: 48 }}>
      <div style={{ ...row, fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
        <svg width="45" height="45" viewBox="0 0 24 24" style={{ marginRight: 12 }}>
          <rect width="24" height="24" rx="6" fill="#8054ef" />
          <path d="M12 5 4 9l8 4 8-4-8-4ZM4 12l8 4 8-4M4 15l8 4 8-4" fill="none"
            stroke="white" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        TokenWise
      </div>
      <div style={{ fontSize: 24, color: "#ede9fe" }}>{coverage}</div>
    </div>
    <div style={{ fontSize: 57, letterSpacing: -2, fontWeight: 700, marginTop: 12, marginBottom: 23 }}>{title}</div>
    <div style={{ display: "flex", flexDirection: "column", background: "white", color: "#231943",
      padding: "10px 16px", borderRadius: 24 }}>
      <div style={{ ...row, height: 54, color: "#6433ba", fontSize: 24, padding: "0 20px" }}>
        <div style={{ flexGrow: 1 }}>USD / month</div>
        {scenarios.map(s => <div key={s.label} style={{ display: "flex", width, justifyContent: "flex-end" }}>{s.label}</div>)}
      </div>
      {metrics.map(([key, label]) => {
        const highlight = key === "saved";
        return <div key={key} style={{ ...row, height: highlight ? 80 : 64, padding: "0 20px",
          background: highlight ? "#dcfceF" : "white", borderRadius: 14,
          color: highlight ? "#05634d" : key === "extra" ? "#564e70" : "#231943" }}>
          <div style={{ fontSize: 28, flexGrow: 1 }}>{label}</div>
          {scenarios.map(s => {
            const percent = highlight && s.percent;
            const length = s[key].length + (percent ? percent.length + 1 : 0);
            const fontSize = Math.min(highlight ? 43 : 34, Math.floor(width / (length * 0.62)));
            return <div key={s.label} style={{ display: "flex", alignItems: "center", justifyContent: "flex-end",
              width, fontSize, fontWeight: 700 }}>
              {s[key]}
              {percent && <span style={{ fontSize: Math.max(21, fontSize * 0.7), marginLeft: 14 }}>{percent}</span>}
            </div>;
          })}
        </div>;
      })}
    </div>
    <div style={{ fontSize: 23, marginTop: 21 }}>{"* " + data.disclosure}</div>
    <div style={{ ...row, color: "#ddd6fe", fontSize: 21, marginTop: 12 }}>
      <span>Evaluated {evaluationDate}</span><span>Pricing catalog {catalogVersion}</span>
    </div>
  </div>;
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const view = await loadReport((await params).slug);
  if (!view) return new Response("Report unavailable", { status: 404, headers });
  return new ImageResponse(<Card data={socialSummary(view)} />, { ...size, headers });
}
