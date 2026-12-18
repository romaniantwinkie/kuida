import { CompliancePage } from "@/components/demo/compliance-demo";
import { LiveRecord } from "@/components/live/live-record";
import { getSession } from "@/server/auth";

export const metadata = { title: "Record" };

export default async function Page() {
  const s = await getSession();
  if (s?.agency) return <LiveRecord agencyId={s.agency.id} timeZone={s.agency.timezone} />;
  return <CompliancePage />;
}
