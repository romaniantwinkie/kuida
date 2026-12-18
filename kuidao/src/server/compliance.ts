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

const DOC = Object.fromEntries(DEFAULT_DOCUMENTS.map((d) => [d.key, d.en]));
const docName = (k: unknown) => DOC[String(k)] ?? String(k ?? "a document");

type Row = { id: string; at: Date; action: string; detail: Record<string, unknown>; actor: string | null; actorKind: string | null; subject: string | null };

const REASON: Record<string, string> = {
  "not-screened": "not screened",
  "not-connected": "not connected",
  "no-texts": "no texts or app alerts",
  "already-offered": "already offered",
  "send-failed": "text failed",
};

function describe(r: Row): Omit<ComplianceEvent, "id" | "at" | "who"> | null {
  const d = r.detail ?? {};
  const who = r.subject ?? "";
  const shift = d.shift ? `Shift #${d.shift}` : "A shift";
  switch (r.action) {
    case "document.viewed": return { kind: "view", subject: who, detail: `Viewed ${docName(d.doc)}` };
    case "caregiver.profile_viewed": return { kind: "view", subject: who, detail: "Viewed the caregiver's profile" };
    case "caregiver.screened": return { kind: "check", subject: who, detail: `Marked Level 2 screening checked on ${d.on}` };
    case "caregiver.screening_cleared": return { kind: "check", subject: who, detail: "Cleared the screening date" };
    case "agency.license_check": return { kind: "check", subject: "Agency license", detail: `License check: ${String(d.outcome ?? d.to ?? "recorded").replace("_", " ")}${d.source ? ` on ${d.source}` : ""}` };
    case "shift.offers_sent": {
      const sent = Number(d.sent ?? 0), held = Number(d.skipped ?? 0);
      const reasons = Object.entries((d.reasons as Record<string, number>) ?? {}).map(([k, n]) => `${n} ${REASON[k] ?? k}`).join(", ");
      if (!sent && held) return { kind: "block", subject: shift, detail: `No offers sent; held back ${held}${reasons ? ` (${reasons})` : ""}` };
      return { kind: "offer", subject: shift, detail: `Offer sent to ${sent} caregiver${sent === 1 ? "" : "s"}${held ? `; held back ${held}${reasons ? ` (${reasons})` : ""}` : ""}` };
    }
    case "shift.filled": return { kind: "offer", subject: shift, detail: d.via === "text" ? `Filled by text reply from ${who || "a caregiver"}` : d.via === "app" ? `Taken in the app by ${who || "a caregiver"}` : "Marked filled" };
    case "documents.shared": return { kind: "share", subject: who, detail: `Shared ${d.count} document${d.count === 1 ? "" : "s"} with the agency for ${d.days} days` };
    case "documents.unshared": return { kind: "share", subject: who, detail: "Stopped sharing documents with the agency" };
    case "documents.requested": return { kind: "share", subject: who, detail: "Agency asked for documents" };
    case "connection.requested": return { kind: "account", subject: who, detail: "Asked to connect" };
    case "shift.created": return { kind: "account", subject: shift, detail: "Shift posted" };
    case "shift.cancelled": return { kind: "account", subject: shift, detail: "Shift cancelled" };
    case "team.invited": return { kind: "account", subject: String(d.email ?? "Team"), detail: "Invited to the team" };
    case "team.removed": return { kind: "account", subject: String(d.email ?? "Team"), detail: "Removed from the team" };
    case "billing.subscribed":
    case "billing.status": return { kind: "account", subject: "Billing", detail: d.status ? `Subscription ${String(d.status).replace("_", " ")}` : `Subscribed to ${d.plan}` };
    default: return null;
  }
}

export async function complianceLog(agencyId: string, opts: { kind?: ComplianceKind; before?: Date; limit?: number } = {}): Promise<ComplianceEvent[]> {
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
    const e = describe(r);
    if (!e || (opts.kind && e.kind !== opts.kind)) continue;
    const byText = r.action === "shift.filled" && (r.detail?.via === "text" || r.detail?.via === "app");
    const who = byText || r.actorKind === "caregiver" ? (r.subject ?? "Caregiver") : r.actorKind === "admin" || !r.actor ? "Cercana" : r.actor;
    out.push({ id: r.id, at: r.at, who, ...e });
    if (out.length >= limit) break;
  }
  return out;
}

const csvCell = (v: string) => (/[",\n]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v);

export function complianceCsv(events: ComplianceEvent[], timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  const lines = [["When", "Type", "Who", "About", "What"].join(",")];
  for (const e of events) lines.push([fmt.format(e.at), e.kind, e.who, e.subject, e.detail].map(csvCell).join(","));
  return lines.join("\n") + "\n";
}
