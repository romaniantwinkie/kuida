import { PageHead } from "@/components/page-head";
import { RosterDemo } from "@/components/demo/roster-demo";
import { LiveRoster } from "@/components/live/live-roster";
import { getSession } from "@/server/auth";
import { rosterEntries } from "@/server/queries";
import { serverT } from "@/lib/lang-server";

export const metadata = { title: "Roster" };

export default async function RosterPage() {
  const s = await getSession();
  if (!s?.agency) return <RosterDemo />;
  const rows = await rosterEntries(s.agency.id);
  const joined = rows.filter((r) => r.caregiverId).length;
  const t = await serverT();
  return (
    <>
      <PageHead
        eyebrow={t({ en: "Your caregivers", es: "Sus cuidadores" })}
        title={t({ en: "Roster", es: "Personal" })}
        sub={t({
          en: `${rows.length} on your roster · ${joined} on Cercana · phone numbers stay private`,
          es: `${rows.length} en su personal · ${joined} en Cercana · los teléfonos son privados`,
        })}
      />
      <LiveRoster rows={rows} />
    </>
  );
}
