"use client";

import { useMemo, useRef, useState } from "react";
import { useSlashFocus } from "@/components/ui/use-slash-focus";
import { ChevronRight, Search, Upload, UserPlus, Users } from "lucide-react";
import { CaregiverAvatar } from "@/components/caregiver-avatar";
import { CaregiverCard, CardActions } from "@/components/caregiver-card";
import { PageHead } from "@/components/page-head";
import { RosterImport, type Invitee } from "@/components/roster-import";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SlideOver } from "@/components/ui/slide-over";
import { CAREGIVERS, DAYS, fmtHour, type Caregiver } from "@/lib/data";
import { cn } from "@/lib/cn";
import { demoDay, demoLang, demoRole, demoText } from "@/lib/demo-es";
import { useLang } from "@/lib/i18n";

const FILTERS = [
  { id: "all", label: { en: "All", es: "Todos" } },
  { id: "compliance", label: { en: "Credential issues", es: "Problemas de credenciales" } },
  { id: "weekends", label: { en: "Available weekends", es: "Disponibles fines de semana" } },
  { id: "spanish", label: { en: "Spanish", es: "Español" } },
  { id: "invited", label: { en: "Invited", es: "Invitados" } },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

function credIssues(c: Caregiver) {
  return c.credentials.filter((cr) => cr.expiresInDays <= 30);
}

const SORTS = [
  { id: "name", label: { en: "Name", es: "Nombre" } },
  { id: "reliability", label: { en: "Best reply rate", es: "Mejor tasa de respuesta" } },
  { id: "hours", label: { en: "Wants the most hours", es: "Quiere más horas" } },
  { id: "issues", label: { en: "Credential issues first", es: "Problemas de credenciales primero" } },
] as const;
type SortId = (typeof SORTS)[number]["id"];

function matches(c: Caregiver, filter: FilterId) {
  if (filter === "compliance") return credIssues(c).length > 0;
  if (filter === "weekends") return c.availability.days.some((d) => d >= 5);
  if (filter === "spanish") return c.languages.includes("Spanish");
  if (filter === "invited") return false;
  return true;
}

export function RosterDemo() {
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];
  const [filter, setFilter] = useState<FilterId>("all");
  const [sort, setSort] = useState<SortId>("name");
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search);
  const [openId, setOpenId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [invited, setInvited] = useState<Invitee[]>([{ name: "Carmen Ruiz", mobile: "", role: "HHA", zip: "33135", languages: "Spanish" }]);

  const searched = useMemo(() => CAREGIVERS.filter((c) => !q || `${c.firstName} ${c.lastInitial} ${c.area} ${c.role}`.toLowerCase().includes(q.toLowerCase())), [q]);
  const rows = useMemo(() => {
    const list = searched.filter((c) => matches(c, filter));
    const by: Record<SortId, (a: Caregiver, b: Caregiver) => number> = {
      name: (a, b) => a.firstName.localeCompare(b.firstName),
      reliability: (a, b) => b.reliability - a.reliability,
      hours: (a, b) => b.weeklyHours - a.weeklyHours,
      issues: (a, b) => credIssues(b).length - credIssues(a).length || a.firstName.localeCompare(b.firstName),
    };
    return [...list].sort(by[sort]);
  }, [searched, filter, sort]);
  const invitedCount = invited.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase())).length;
  const invitedRows = invited.filter((p) => (filter === "all" || filter === "invited") && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  const filtered = filter !== "all" || q.length > 0;
  const open = CAREGIVERS.find((c) => c.id === openId);

  return (
    <>
      <PageHead
        eyebrow={t({ en: "Your caregivers", es: "Sus cuidadores" })}
        title={t({ en: "Roster", es: "Equipo" })}
        sub={t({
          en: `${CAREGIVERS.length} active · ${invited.length} invited · phone numbers stay private`,
          es: `${CAREGIVERS.length} activos · ${invited.length} invitados · los teléfonos son privados`,
        })}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setImporting(true)}>
              <Upload className="size-4" /> {t({ en: "Import roster", es: "Importar equipo" })}
            </Button>
            <Button onClick={() => setImporting(true)}>
              <UserPlus className="size-4" /> {t({ en: "Invite caregivers", es: "Invitar cuidadores" })}
            </Button>
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-4 border-b border-line p-4">
          <div className="w-full sm:w-72">
            <label htmlFor="roster-search" className="text-sm font-medium">
              {t({ en: "Search", es: "Buscar" })}
            </label>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input ref={search} id="roster-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ en: "e.g. Xiomara, Northside, CNA", es: "p. ej. Xiomara, Northside, CNA" })} className="field mt-0 pl-11 pr-10" />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-line px-1.5 font-mono text-xs text-muted" aria-hidden="true">
                /
              </kbd>
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t({ en: "Filter roster", es: "Filtrar equipo" })}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                  filter === f.id ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:text-ink",
                )}
              >
                {t(f.label)}
                <span className="ml-1.5 tabular-nums opacity-70">{f.id === "invited" ? invitedCount : searched.filter((c) => matches(c, f.id)).length + (f.id === "all" ? invitedCount : 0)}</span>
              </button>
            ))}
          </div>
          <label className="ml-auto block text-sm font-medium">
            {t({ en: "Sort", es: "Ordenar" })}
            <select className="field mt-2 min-w-48" value={sort} onChange={(e) => setSort(e.target.value as SortId)}>
              {SORTS.map((x) => (
                <option key={x.id} value={x.id}>
                  {t(x.label)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {rows.length === 0 && invitedRows.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={Search}
              title={t({ en: "No caregivers match these filters", es: "Ningún cuidador coincide con estos filtros" })}
              body={t({ en: "Try a different name or area, or clear the filters to see your whole roster.", es: "Pruebe otro nombre o zona, o borre los filtros para ver todo su equipo." })}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setFilter("all");
                    setQ("");
                  }}
                >
                  {t({ en: "Clear all filters", es: "Borrar todos los filtros" })}
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title={t({ en: "Your roster is empty", es: "Su equipo está vacío" })}
              body={t({ en: "Import your caregivers from a spreadsheet. Each gets one invite text and joins in about three minutes.", es: "Importe sus cuidadores desde una hoja de cálculo. Cada uno recibe un mensaje de invitación y se une en unos tres minutos." })}
              action={<Button onClick={() => setImporting(true)}>{t({ en: "Import roster", es: "Importar equipo" })}</Button>}
            />
          )
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-line bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th className="px-6 py-3">{t({ en: "Caregiver", es: "Cuidador" })}</th>
                  <th className="px-4 py-3">{t({ en: "Availability", es: "Disponibilidad" })}</th>
                  <th className="px-4 py-3">{t({ en: "Wants (h/week)", es: "Quiere (h/semana)" })}</th>
                  <th className="px-4 py-3">{t({ en: "Reply rate", es: "Tasa de respuesta" })}</th>
                  <th className="px-4 py-3">{t({ en: "Credentials", es: "Credenciales" })}</th>
                  <th className="w-12 px-4 py-3">
                    <span className="sr-only">{t({ en: "Open", es: "Abrir" })}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((c) => {
                  const issues = credIssues(c);
                  const otPct = Math.min(100, (c.weeklyHours / 40) * 100);
                  return (
                    <tr key={c.id} onClick={() => setOpenId(c.id)} className="group cursor-pointer transition-colors hover:bg-surface-2">
                      <td className="px-6 py-3">
                        <button type="button" onClick={() => setOpenId(c.id)} className="flex min-h-11 items-center gap-3 text-left" aria-label={t({ en: `Open ${c.firstName} ${c.lastInitial}. profile`, es: `Abrir el perfil de ${c.firstName} ${c.lastInitial}.` })}>
                          <CaregiverAvatar caregiver={c} className="size-10" />
                          <span>
                            <span className="block font-semibold group-hover:text-brand">
                              {c.firstName} {c.lastInitial}.
                            </span>
                            <span className="block text-sm text-muted">
                              {demoRole(c.role, lang)} · {c.area} · {c.languages.map((l) => demoLang(l, lang)).join("/")}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1" aria-label={`${c.availability.days.map((d) => demoDay(d, lang)).join(", ")}, ${fmtHour(c.availability.start)} ${t({ en: "to", es: "a" })} ${fmtHour(c.availability.end)}`}>
                          {DAYS.map((d, i) => (
                            <span key={d} className={cn("grid size-6 place-items-center rounded-md text-xs font-semibold", c.availability.days.includes(i) ? "bg-brand-soft text-brand" : "bg-surface-2 text-muted")} aria-hidden="true">
                              {demoDay(i, lang)[0]}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {fmtHour(c.availability.start)}–{fmtHour(c.availability.end)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-2">
                            <div className="h-full rounded-full bg-brand" style={{ width: `${otPct}%` }} />
                          </div>
                          <span className="tabular-nums">{c.weeklyHours}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{c.reliability}%</td>
                      <td className="px-4 py-3">
                        {issues.length === 0 ? (
                          <Badge tone="ok" dot>
                            {t({ en: "All current", es: "Todo vigente" })}
                          </Badge>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {issues.map((cr) => (
                              <Badge key={cr.name} tone={cr.expiresInDays < 0 ? "danger" : "warn"} dot>
                                {demoText(cr.name, lang)} {cr.expiresInDays < 0 ? t({ en: "expired", es: "vencido" }) : `${cr.expiresInDays} d`}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </td>
                    </tr>
                  );
                })}
                {invitedRows.map((p, i) => (
                  <tr key={`inv-${i}`} className="text-muted">
                    <td className="px-6 py-3">
                      <span className="flex min-h-11 items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-full border border-dashed border-line text-xs">{p.name.slice(0, 1)}</span>
                        <span>
                          <span className="block font-medium text-ink">{p.name}</span>
                          <span className="block text-sm">{[p.role && demoRole(p.role, lang), p.zip, p.languages && demoLang(p.languages, lang)].filter(Boolean).join(" · ")}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3" colSpan={3}>
                      {t({ en: "Invite sent by text · waiting for them to finish their profile", es: "Invitación enviada por mensaje · esperando que complete su perfil" })}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="info" dot>
                        {t({ en: "Invited", es: "Invitado" })}
                      </Badge>
                    </td>
                    <td />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <RosterImport open={importing} onClose={() => setImporting(false)} onInvite={(people) => setInvited((x) => [...x, ...people])} />
      {open && (
        <SlideOver open onClose={() => setOpenId(null)} title={t({ en: `${open.firstName} ${open.lastInitial}. · profile`, es: `${open.firstName} ${open.lastInitial}. · perfil` })} footer={<CardActions caregiver={open} />}>
          <CaregiverCard caregiver={open} />
        </SlideOver>
      )}
    </>
  );
}
