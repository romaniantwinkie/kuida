import "server-only";
import { DEFAULT_DOCUMENTS } from "@/lib/documents";
import { sql } from "./db";

/**
 * The agency's compliance log, built from the audit log: who looked at which document, who was
 * screened and by whom, which offers went out and which were held back, and account changes.
 * Caregivers appear as first name and last initial. No health data is ever in here.
 */
export type ComplianceKind = "view" | "check" | "offer" | "block" | "share" | "account";
export type ComplianceEvent = { id: string; at: Date; kind: ComplianceKind; who: string; subject: string; detail: string };

type Lang = "en" | "es";
type Pair = { en: string; es: string };

const DOC = Object.fromEntries(DEFAULT_DOCUMENTS.map((d) => [d.key, { en: d.en, es: d.es || d.en }]));
const docName = (k: unknown, lang: Lang) => DOC[String(k)]?.[lang] ?? String(k ?? (lang === "es" ? "un documento" : "a document"));

type Row = { id: string; at: Date; action: string; detail: Record<string, unknown>; actor: string | null; actorKind: string | null; subject: string | null };

const REASON: Record<string, Pair> = {
  "not-screened": { en: "not screened", es: "sin verificar" },
  "not-connected": { en: "not connected", es: "sin conexión" },
  "no-texts": { en: "no texts or app alerts", es: "sin textos ni alertas de la app" },
  "already-offered": { en: "already offered", es: "ya tenían la oferta" },
  "send-failed": { en: "text failed", es: "el texto falló" },
};

/** Words that come from stored values (license outcomes, billing states). */
const WORD: Record<string, Pair> = {
  verified: { en: "verified", es: "verificada" },
  approved: { en: "approved", es: "aprobada" },
  not_found: { en: "not found", es: "no encontrada" },
  expired: { en: "expired", es: "vencida" },
  mismatch: { en: "mismatch", es: "no coincide" },
  pending: { en: "pending", es: "pendiente" },
  recorded: { en: "recorded", es: "registrada" },
  suspended: { en: "suspended", es: "suspendida" },
  trialing: { en: "trialing", es: "en prueba gratis" },
  active: { en: "active", es: "activa" },
  past_due: { en: "past due", es: "con pago atrasado" },
  canceled: { en: "canceled", es: "cancelada" },
  cancelled: { en: "cancelled", es: "cancelada" },
  unpaid: { en: "unpaid", es: "sin pagar" },
  incomplete: { en: "incomplete", es: "incompleta" },
};
const word = (v: unknown, lang: Lang) => WORD[String(v)]?.[lang] ?? String(v).replace("_", " ");

function describe(r: Row, lang: Lang): Omit<ComplianceEvent, "id" | "at" | "who"> | null {
  const t = (c: Pair) => c[lang];
  const es = lang === "es";
  const d = r.detail ?? {};
  const who = r.subject ?? "";
  const shift = d.shift ? t({ en: `Shift #${d.shift}`, es: `Turno #${d.shift}` }) : t({ en: "A shift", es: "Un turno" });
  const anyone = t({ en: "a caregiver", es: "un cuidador" });
  switch (r.action) {
    case "document.viewed": return { kind: "view", subject: who, detail: t({ en: `Viewed ${docName(d.doc, lang)}`, es: `Vio ${docName(d.doc, lang)}` }) };
    case "caregiver.profile_viewed": return { kind: "view", subject: who, detail: t({ en: "Viewed the caregiver's profile", es: "Vio el perfil del cuidador" }) };
    case "caregiver.screened": return { kind: "check", subject: who, detail: t({ en: `Marked Level 2 screening checked on ${d.on}`, es: `Marcó la verificación de Nivel 2 revisada el ${d.on}` }) };
    case "caregiver.screening_cleared": return { kind: "check", subject: who, detail: t({ en: "Cleared the screening date", es: "Borró la fecha de verificación" }) };
    case "agency.license_check": {
      const out = word(d.outcome ?? d.to ?? "recorded", lang);
      return { kind: "check", subject: t({ en: "Agency license", es: "Licencia de la agencia" }), detail: es ? `Revisión de licencia: ${out}${d.source ? ` en ${d.source}` : ""}` : `License check: ${out}${d.source ? ` on ${d.source}` : ""}` };
    }
    case "shift.offers_sent": {
      const sent = Number(d.sent ?? 0), held = Number(d.skipped ?? 0);
      const reasons = Object.entries((d.reasons as Record<string, number>) ?? {}).map(([k, n]) => `${n} ${REASON[k]?.[lang] ?? k}`).join(", ");
      const why = reasons ? ` (${reasons})` : "";
      if (!sent && held) return { kind: "block", subject: shift, detail: es ? `No se envió ninguna oferta; ${held} retenida${held === 1 ? "" : "s"}${why}` : `No offers sent; held back ${held}${why}` };
      return {
        kind: "offer",
        subject: shift,
        detail: es
          ? `Oferta enviada a ${sent} cuidador${sent === 1 ? "" : "es"}${held ? `; ${held} retenida${held === 1 ? "" : "s"}${why}` : ""}`
          : `Offer sent to ${sent} caregiver${sent === 1 ? "" : "s"}${held ? `; held back ${held}${why}` : ""}`,
      };
    }
    case "shift.filled":
      return {
        kind: "offer",
        subject: shift,
        detail: d.via === "text"
          ? t({ en: `Filled by text reply from ${who || anyone}`, es: `Cubierto por respuesta de texto de ${who || anyone}` })
          : d.via === "app"
            ? t({ en: `Taken in the app by ${who || anyone}`, es: `Tomado en la app por ${who || anyone}` })
            : t({ en: "Marked filled", es: "Marcado como cubierto" }),
      };
    case "documents.shared": {
      const n = Number(d.count ?? 0);
      return { kind: "share", subject: who, detail: es ? `Compartió ${n} documento${n === 1 ? "" : "s"} con la agencia por ${d.days} días` : `Shared ${n} document${n === 1 ? "" : "s"} with the agency for ${d.days} days` };
    }
    case "documents.unshared": return { kind: "share", subject: who, detail: t({ en: "Stopped sharing documents with the agency", es: "Dejó de compartir documentos con la agencia" }) };
    case "documents.requested": return { kind: "share", subject: who, detail: t({ en: "Agency asked for documents", es: "La agencia pidió documentos" }) };
    case "documents.purged": return { kind: "share", subject: who, detail: t({ en: "Removed documents Cercana never keeps", es: "Se borraron documentos que Cercana nunca guarda" }) };
    case "connection.requested": return { kind: "account", subject: who, detail: t({ en: "Asked to connect", es: "Pidió conectarse" }) };
    case "shift.created": return { kind: "account", subject: shift, detail: t({ en: "Shift posted", es: "Turno publicado" }) };
    case "shift.cancelled": return { kind: "account", subject: shift, detail: t({ en: "Shift cancelled", es: "Turno cancelado" }) };
    case "team.invited": return { kind: "account", subject: String(d.email ?? t({ en: "Team", es: "Equipo" })), detail: t({ en: "Invited to the team", es: "Invitado al equipo" }) };
    case "team.removed": return { kind: "account", subject: String(d.email ?? t({ en: "Team", es: "Equipo" })), detail: t({ en: "Removed from the team", es: "Quitado del equipo" }) };
    case "billing.subscribed":
    case "billing.status":
      return {
        kind: "account",
        subject: t({ en: "Billing", es: "Facturación" }),
        detail: d.status
          ? t({ en: `Subscription ${word(d.status, "en")}`, es: `Suscripción ${word(d.status, "es")}` })
          : t({ en: `Subscribed to ${d.plan}`, es: `Suscrito a ${d.plan}` }),
      };
    default: return null;
  }
}

export async function complianceLog(agencyId: string, opts: { kind?: ComplianceKind; before?: Date; limit?: number; lang?: Lang } = {}): Promise<ComplianceEvent[]> {
  const limit = Math.min(opts.limit ?? 100, 1000);
  const rows = await sql<Row[]>`
    select l.id::text, l.at, l.action, l.detail, u.name as actor, u.kind as actor_kind,
           case when p.user_id is not null then p.first_name || ' ' || left(p.last_name, 1) || '.' end as subject
    from audit_log l
    left join users u on u.id = l.user_id
    left join caregiver_profiles p on p.user_id = coalesce(
      case when l.detail->>'caregiver' ~ '^[0-9a-f-]{36}$' then (l.detail->>'caregiver')::uuid end,
      case when l.action = 'shift.filled' then l.user_id end)
    where l.agency_id = ${agencyId} ${opts.before ? sql`and l.at < ${opts.before}` : sql``}
    order by l.at desc
    limit ${limit * 2}`;
  const out: ComplianceEvent[] = [];
  for (const r of rows) {
    const lang = opts.lang ?? "en";
    const e = describe(r, lang);
    if (!e || (opts.kind && e.kind !== opts.kind)) continue;
    const byText = r.action === "shift.filled" && (r.detail?.via === "text" || r.detail?.via === "app");
    const who = byText || r.actorKind === "caregiver" ? (r.subject ?? (lang === "es" ? "Cuidador" : "Caregiver")) : r.actorKind === "admin" || !r.actor ? "Cercana" : r.actor;
    out.push({ id: r.id, at: r.at, who, ...e });
    if (out.length >= limit) break;
  }
  return out;
}

const csvCell = (v: string) => (/[",\n]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v);

const KIND_NAME: Record<ComplianceKind, Pair> = {
  view: { en: "view", es: "consulta" },
  check: { en: "check", es: "verificación" },
  offer: { en: "offer", es: "oferta" },
  block: { en: "held back", es: "retenida" },
  share: { en: "documents", es: "documentos" },
  account: { en: "account", es: "cuenta" },
};

export function complianceCsv(events: ComplianceEvent[], timeZone: string, lang: Lang = "en"): string {
  const fmt = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  const head = lang === "es" ? ["Cuándo", "Tipo", "Quién", "Sobre", "Qué pasó"] : ["When", "Type", "Who", "About", "What"];
  const lines = [head.join(",")];
  for (const e of events) lines.push([fmt.format(e.at), KIND_NAME[e.kind][lang], e.who, e.subject, e.detail].map(csvCell).join(","));
  return lines.join("\n") + "\n";
}
