import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PublicReport } from "@/components/results/PublicReport";
import { loadReport } from "@/server/reports/handler";

export const metadata: Metadata = {
  title: "Shared cost report | TokenWise",
  description: "A shared estimate of monthly LLM costs and qualified savings.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const view = await loadReport((await params).slug);
  if (!view) notFound();
  return <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8">
    <Link prefetch={false} href="/" className="text-xl font-bold text-violet-800">TokenWise</Link>
    <h1 className="text-3xl font-semibold tracking-tight">Shared cost report</h1>
    <PublicReport view={view} />
    <Link prefetch={false} className="inline-block rounded-lg bg-violet-700 px-4 py-3 font-semibold text-white" href="/">Create a new estimate</Link>
  </main>;
}
