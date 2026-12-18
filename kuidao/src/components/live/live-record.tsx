import Link from "next/link";
import { Download, ScrollText } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge, type Tone } from "@/components/ui/badge";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { serverT } from "@/lib/lang-server";
import { complianceLog, type ComplianceKind } from "@/server/compliance";

const KINDS: { id: ComplianceKind | "all"; label: string; es: string; tone: Tone }[] = [
  { id: "all", label: "All", es: "Todo", tone: "muted" },
  { id: "offer", label: "Offers", es: "Ofertas", tone: "info" },
  { id: "block", label: "Held back", es: "Retenidas", tone: "warn" },
  { id: "check", label: "Checks", es: "Verificaciones", tone: "ok" },
  { id: "view", label: "Views", es: "Consultas", tone: "muted" },
  { id: "share", label: "Documents", es: "Documentos", tone: "brand" },
  { id: "account", label: "Account", es: "Cuenta", tone: "muted" },
];
const TONE = Object.fromEntries(KINDS.map((k) => [k.id, k.tone])) as Record<ComplianceKind, Tone>;
const LABEL = Object.fromEntries(KINDS.map((k) => [k.id, { en: k.label, es: k.es }])) as Record<ComplianceKind, { en: string; es: string }>;
const PAGE = 50;

/** The office's real record: who looked at what, who was screened, which offers went out or were held back. */
export async function LiveRecord({ agencyId, timeZone, kind, before }: { agencyId: string; timeZone: string; kind?: string; before?: string }) {
  const k = KINDS.some((x) => x.id === kind && x.id !== "all") ? (kind as ComplianceKind) : undefined;
  const b = before ? new Date(before) : undefined;
  const t = await serverT();
  const rows = await complianceLog(agencyId, { kind: k, before: b && !Number.isNaN(b.getTime()) ? b : undefined, limit: PAGE, lang: t.lang });
  const when = (d: Date) => new Date(d).toLocaleString(t.lang === "es" ? "es-US" : "en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const href = (over: { kind?: string; before?: string }) => {
    const q = new URLSearchParams();
    const kk = "kind" in over ? over.kind : k;
    if (kk && kk !== "all") q.set("kind", kk);
    if (over.before) q.set("before", over.before);
    const s = q.toString();
    return `/app/compliance${s ? `?${s}` : ""}`;
  };
  return (
    <>
      <PageHead
        eyebrow={t({ en: "Your office", es: "Su oficina" })}
        title={t({ en: "Record", es: "Registro" })}
        sub={t({ en: "Who looked at which document, who was screened, and which offers went out or were held back. Caregivers show as first name and last initial.", es: "Quién vio qué documento, a quién se verificó y qué ofertas salieron o se retuvieron. Los cuidadores aparecen con nombre e inicial del apellido." })}
        action={
          <a href="/api/compliance/export" className={buttonClass("secondary")} download>
            <Download aria-hidden="true" className="size-4" /> {t({ en: "Download CSV", es: "Descargar CSV" })}
          </a>
        }
      />
      <nav aria-label={t({ en: "Filter the record", es: "Filtrar el registro" })} className="mb-4 flex flex-wrap gap-2">
        {KINDS.map((x) => {
          const on = (k ?? "all") === x.id;
          return (
            <Link
              key={x.id}
              href={href({ kind: x.id })}
              aria-current={on ? "page" : undefined}
              className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm", on ? "border-ink bg-ink text-bg" : "border-line bg-surface text-muted hover:text-ink")}
            >
              {t({ en: x.label, es: x.es })}
            </Link>
          );
        })}
      </nav>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          k || b ? (
            <EmptyState icon={ScrollText} title={t({ en: "Nothing here", es: "No hay nada aquí" })} body={t({ en: "No entries match this filter.", es: "Ninguna entrada coincide con este filtro." })} action={<ButtonLink href="/app/compliance" variant="secondary">{t({ en: "Show everything", es: "Mostrar todo" })}</ButtonLink>} />
          ) : (
            <EmptyState icon={ScrollText} title={t({ en: "Nothing recorded yet", es: "Aún no hay registros" })} body={t({ en: "Add a shift or connect a caregiver and it shows up here.", es: "Agregue un turno o conéctese con un cuidador y aparecerá aquí." })} action={<ButtonLink href="/app/shifts?new=1">{t({ en: "Add a shift", es: "Agregar un turno" })}</ButtonLink>} />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th className="px-6 py-3">{t({ en: "When", es: "Cuándo" })}</th>
                  <th className="px-4 py-3">{t({ en: "Type", es: "Tipo" })}</th>
                  <th className="px-4 py-3">{t({ en: "About", es: "Sobre" })}</th>
                  <th className="px-4 py-3">{t({ en: "What happened", es: "Qué pasó" })}</th>
                  <th className="px-4 py-3">{t({ en: "By", es: "Por" })}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-6 py-3 tabular-nums text-muted">{when(r.at)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={TONE[r.kind]} dot>
                        {t(LABEL[r.kind])}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium">{r.subject}</td>
                    <td className="px-4 py-3">{r.detail}</td>
                    <td className="px-4 py-3 text-muted">{r.who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {rows.length === PAGE && (
        <div className="mt-4 flex justify-center">
          <ButtonLink href={href({ before: new Date(rows[rows.length - 1].at).toISOString() })} variant="secondary">
            {t({ en: "Show older entries", es: "Ver entradas anteriores" })}
          </ButtonLink>
        </div>
      )}
    </>
  );
}
