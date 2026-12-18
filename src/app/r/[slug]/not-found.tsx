import Link from "next/link";
import { unavailableMetadata as metadata } from "@/server/reports/social";

export { metadata };

export default function ReportUnavailable() {
  return <main className="mx-auto max-w-xl space-y-4 px-5 py-12">
    <h1 className="text-2xl font-semibold">Report unavailable</h1>
    <p>Check the link or ask the sender for a new one. Reports can expire or be revoked.</p>
    <Link className="text-violet-800 underline" href="/">Create a new TokenWise estimate</Link>
  </main>;
}
