import { redirect } from "next/navigation";
import { PageHead } from "@/components/page-head";
import { TeamManager } from "@/components/live/team-manager";
import { getSession } from "@/server/auth";
import { teamMembers } from "@/server/queries";
import { serverT } from "@/lib/lang-server";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const s = await getSession();
  if (!s?.agency) redirect("/sign-in");
  const rows = await teamMembers(s.agency.id);
  const t = await serverT();
  const fmt = new Intl.DateTimeFormat(t.lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", timeZone: s.agency.timezone });
  const members = rows.map((m) => ({ userId: m.userId, email: m.email, name: m.name, role: m.role, lastLogin: m.lastLoginAt ? fmt.format(m.lastLoginAt) : null }));
  return (
    <>
      <PageHead
        eyebrow={t({ en: "Office", es: "Oficina" })}
        title={t({ en: "Team", es: "Equipo" })}
        sub={t({ en: `People who can manage shifts for ${s.agency.name}.`, es: `Personas que pueden manejar turnos de ${s.agency.name}.` })}
      />
      <TeamManager members={members} isOwner={s.agency.role === "owner"} me={s.user.id} />
    </>
  );
}
