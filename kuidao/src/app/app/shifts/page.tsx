import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScoreRing } from "@/components/ui/score-ring";
import { clientById, SHIFTS, shiftLabel } from "@/lib/data";
import { fillChance, rankForShift } from "@/lib/match";
import { LiveShiftsTable } from "@/components/live/shifts-table";
import { getSession } from "@/server/auth";
import { agencyDetails, listShifts } from "@/server/queries";
import { serverT } from "@/lib/lang-server";
import { demoLevel, demoShiftLabel, demoText } from "@/lib/demo-es";
import { langLabel } from "@/lib/catalog";

export const metadata = { title: "Shifts" };

const STATUS = { open: { label: { en: "Open", es: "Abierto" }, tone: "accent" }, outreach: { label: { en: "Offers out", es: "Ofertas enviadas" }, tone: "info" }, filled: { label: { en: "Filled", es: "Cubierto" }, tone: "ok" } } as const;

export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const s = await getSession();
  if (!s?.agency) return <DemoShifts />;
  const [shifts, a, { new: isNew }, t] = await Promise.all([listShifts(s.agency.id, s.agency.timezone, { includePast: true }), agencyDetails(s.agency.id), searchParams, serverT()]);
  return (
    <>
      <PageHead
        eyebrow={t({ en: "Schedule", es: "Agenda" })}
        title={t({ en: "Shifts", es: "Turnos" })}
        sub={t({ en: "Open shifts for your office. Job details only: area, time, role and pay.", es: "Turnos abiertos de su oficina. Solo datos del trabajo: zona, horario, rol y pago." })}
      />
      <LiveShiftsTable shifts={shifts} defaultZip={a?.zip ?? ""} autoNew={isNew === "1"} />
    </>
  );
}

async function DemoShifts() {
  const t = await serverT();
  const lang = t.lang;
  return (
    <>
      <PageHead
        eyebrow={t({ en: "Schedule", es: "Agenda" })}
        title={t({ en: "Shifts", es: "Turnos" })}
        sub={t({ en: "Every open visit gets a ranked list of caregivers. Open one to send offers.", es: "Cada visita abierta tiene una lista ordenada de cuidadores. Abra una para enviar ofertas." })}
        action={
          <ButtonLink href="/app/search">
            <Sparkles className="size-4" /> {t({ en: "New shift", es: "Nuevo turno" })}
          </ButtonLink>
        }
      />
      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-surface-2/60 text-left text-xs text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">{t({ en: "Shift", es: "Turno" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "When", es: "Cuándo" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "Role", es: "Rol" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "Reason", es: "Motivo" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "Fill chance", es: "Probabilidad" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "Status", es: "Estado" })}</th>
                <th className="px-3 py-3 font-semibold">{t({ en: "Best match", es: "Mejor opción" })}</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {SHIFTS.map((s) => {
                const c = clientById(s.clientId);
                const { eligible } = rankForShift(s);
                const top = eligible[0];
                const st = STATUS[s.status];
                return (
                  <tr key={s.id} className="group hover:bg-surface-2/50">
                    <td className="px-5 py-3">
                      <Link href={`/app/shifts/${s.id}`} className="font-semibold group-hover:text-brand">
                        {c.alias}
                      </Link>
                      <p className="text-xs text-muted">{c.area}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums">{demoShiftLabel(s, lang)}</td>
                    <td className="px-3 py-3">
                      {s.role}
                      {s.language && <span className="text-muted"> · {langLabel(s.language, lang)}</span>}
                    </td>
                    <td className="px-3 py-3 text-muted">{demoText(s.reason, lang)}</td>
                    <td className="px-3 py-3">
                      {s.status === "filled" ? (
                        <span className="text-muted">{t({ en: "Filled", es: "Cubierto" })}</span>
                      ) : (
                        (() => {
                          const f = fillChance(s);
                          return (
                            <span>
                              <b className={f.level === "High" ? "text-ok" : f.level === "Medium" ? "text-warn" : "text-danger"}>{demoLevel(f.level, lang)}</b>{" "}
                              <span className="text-muted">{f.pct}%</span>
                            </span>
                          );
                        })()
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={st.tone} dot>
                        {t(st.label)}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      {top ? (
                        <span className="flex items-center gap-2">
                          <ScoreRing score={top.score} size={32} />
                          <span>
                            {top.caregiver.firstName} {top.caregiver.lastInitial}.
                            <span className="block text-xs text-muted">{t({ en: `${eligible.length} eligible`, es: `${eligible.length} elegibles` })}</span>
                          </span>
                        </span>
                      ) : (
                        <Badge tone="danger">{t({ en: "None eligible", es: "Ninguno elegible" })}</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link href={`/app/shifts/${s.id}`} className="inline-grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink" aria-label={t({ en: `Open ${c.alias}`, es: `Abrir ${c.alias}` })}>
                        <ArrowRight className="size-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
