import { CompliancePage } from "@/components/demo/compliance-demo";
import { LiveRecord } from "@/components/live/live-record";
import { getSession } from "@/server/auth";

export const metadata = { title: "Record" };

export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; before?: string }> }) {
  const s = await getSession();
  const q = await searchParams;
  if (s?.agency) return <LiveRecord agencyId={s.agency.id} timeZone={s.agency.timezone} kind={q.kind} before={q.before} />;
  return <CompliancePage />;
}
