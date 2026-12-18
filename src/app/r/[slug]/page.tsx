import Link from "next/link";
import { cache } from "react";
import { socialMetadata } from "@/server/reports/social";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PublicReport } from "@/components/results/PublicReport";
import { loadReport } from "@/server/reports/handler";

type Props = { params: Promise<{ slug: string }> };
const getReport = cache(async (slug: string) => {
  await connection();
  return loadReport(slug);
});

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return socialMetadata(slug, !!await getReport(slug));
}

export default async function ReportPage({ params }: Props) {
  const view = await getReport((await params).slug);
  if (!view) notFound();
  return <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8">
    <Link prefetch={false} href="/" className="text-xl font-bold text-violet-800">TokenWise</Link>
    <h1 className="text-3xl font-semibold tracking-tight">Shared cost report</h1>
    <PublicReport view={view} />
    <Link prefetch={false} className="inline-block rounded-lg bg-violet-700 px-4 py-3 font-semibold text-white" href="/">Create a new estimate</Link>
  </main>;
}
