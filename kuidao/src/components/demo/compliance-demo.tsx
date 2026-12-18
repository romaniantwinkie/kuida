"use client";

import { useMemo, useState } from "react";
import { Search, ShieldCheck } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

type Pair = { en: string; es: string };

type Kind = "view" | "check" | "offer" | "share";
const KIND: Record<Kind, { label: Pair; tone: Tone }> = {
  view: { label: { en: "Document viewed", es: "Documento consultado" }, tone: "info" },
  check: { label: { en: "Screening recorded", es: "Verificación registrada" }, tone: "ok" },
  offer: { label: { en: "Offer sent", es: "Oferta enviada" }, tone: "muted" },
  share: { label: { en: "Sharing changed", es: "Cambio en lo compartido" }, tone: "warn" },
};

const EVENTS: { at: Pair; kind: Kind; who: string; subject: string; detail: Pair }[] = [
  { at: { en: "Today 8:14a", es: "Hoy 8:14a" }, kind: "view", who: "Ana M.", subject: "Niurka D.", detail: { en: "Viewed CPR / First aid (shared until Dec 2)", es: "Consultó RCP / Primeros auxilios (compartido hasta el 2 de dic.)" } },
  { at: { en: "Today 6:02a", es: "Hoy 6:02a" }, kind: "check", who: "Ana M.", subject: "Daniel S.", detail: { en: "Clearinghouse eligibility checked on Dec 17", es: "Elegibilidad en el Clearinghouse verificada el 17 de dic." } },
  { at: { en: "Today 5:33a", es: "Hoy 5:33a" }, kind: "offer", who: "Ana M.", subject: "Northside #1042", detail: { en: "Text offer sent to 3 screened caregivers (2 Spanish, 1 English)", es: "Oferta por mensaje enviada a 3 cuidadores verificados (2 en español, 1 en inglés)" } },
  { at: { en: "Mon 3:02p", es: "Lun 3:02p" }, kind: "view", who: "Luis T.", subject: "Jennifer L.", detail: { en: "Viewed background check", es: "Consultó la verificación de antecedentes" } },
  { at: { en: "Mon 11:20a", es: "Lun 11:20a" }, kind: "share", who: "Gisela N.", subject: "Gisela N.", detail: { en: "Shared 5 documents with your agency for 30 days", es: "Compartió 5 documentos con su agencia por 30 días" } },
  { at: { en: "Sun 7:45p", es: "Dom 7:45p" }, kind: "check", who: "Luis T.", subject: "Yanelis M.", detail: { en: "Clearinghouse eligibility checked on Dec 14", es: "Elegibilidad en el Clearinghouse verificada el 14 de dic." } },
];

/** List pattern: every compliance-relevant event, searchable, for state surveys. */
export function CompliancePage() {
  const [lang] = useLang();
  const t = (c: Pair) => c[lang];
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const rows = useMemo(
    () => EVENTS.filter((e) => (kind === "all" || e.kind === kind) && (!q || `${e.who} ${e.subject} ${t(e.detail)}`.toLowerCase().includes(q.toLowerCase()))),
    [q, kind, lang],
  );

  return (
    <>
      <PageHead
        eyebrow={t({ en: "Sample data", es: "Datos de muestra" })}
        title={t({ en: "Record", es: "Registro" })}
        sub={t({ en: "Every offer, reply, screening date and document view, with who did it and when.", es: "Cada oferta, respuesta, fecha de verificación y consulta de documentos, con quién lo hizo y cuándo." })}
      />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-4 border-b border-line p-4">
          <div className="w-full sm:w-72">
            <label htmlFor="log-search" className="text-sm font-medium">
              {t({ en: "Search", es: "Buscar" })}
            </label>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input id="log-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ en: "e.g. Daniel, CPR", es: "p. ej. Daniel, RCP" })} className="field mt-0 pl-11" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t({ en: "Filter events", es: "Filtrar eventos" })}>
            {(["all", ...Object.keys(KIND)] as (Kind | "all")[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cn("min-h-11 rounded-full border px-4 text-sm font-medium transition-colors", kind === k ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:text-ink")}
              >
                {k === "all" ? t({ en: "All", es: "Todos" }) : t(KIND[k].label)}
              </button>
            ))}
          </div>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t({ en: "No events match", es: "Ningún evento coincide" })}
            body={t({ en: "Try another name or event type.", es: "Pruebe otro nombre o tipo de evento." })}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQ("");
                  setKind("all");
                }}
              >
                {t({ en: "Clear all filters", es: "Borrar todos los filtros" })}
              </Button>
            }
          />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th className="px-6 py-3">{t({ en: "When", es: "Cuándo" })}</th>
                  <th className="px-4 py-3">{t({ en: "Event", es: "Evento" })}</th>
                  <th className="px-4 py-3">{t({ en: "Caregiver / subject", es: "Cuidador / asunto" })}</th>
                  <th className="px-4 py-3">{t({ en: "Details", es: "Detalles" })}</th>
                  <th className="px-4 py-3">{t({ en: "By", es: "Por" })}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((e, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap px-6 py-3 tabular-nums text-muted">{t(e.at)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={KIND[e.kind].tone} dot>
                        {t(KIND[e.kind].label)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium">{e.subject}</td>
                    <td className="px-4 py-3">{t(e.detail)}</td>
                    <td className="px-4 py-3 text-muted">{e.who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
