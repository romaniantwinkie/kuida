import { ScrollText } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge, type Tone } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { agencyRecord, type RecordRow } from "@/server/record-queries";

/** Actions the caregiver takes themselves. */
const CAREGIVER_ACTS = new Set(["connection.accepted", "connection.declined", "documents.shared", "documents.unshared", "shift.filled"]);

const num = (d: Record<string, unknown>, k: string) => (typeof d[k] === "number" || typeof d[k] === "string" ? String(d[k]) : "");

/** Plain words for each action the server writes. Anything unknown shows its raw name, never a guess. */
function describe(r: RecordRow): { label: string; tone: Tone; detail: string } {
  const d = r.detail ?? {};
  const cg = r.caregiver ?? "a caregiver";
  switch (r.action) {
    case "agency.created":
      return { label: "Office created", tone: "muted", detail: `License ${num(d, "license")}` };
    case "agency.license_check":
      return { label: "License checked", tone: d.outcome === "verified" ? "ok" : "warn", detail: `${num(d, "outcome")} · ${num(d, "source")}` };
    case "shift.created":
      return { label: "Shift added", tone: "info", detail: `#${num(d, "shift")} · ${num(d, "area")} · ${num(d, "date")}` };
    case "shift.updated":
      return { label: "Shift changed", tone: "muted", detail: `#${num(d, "shift")}` };
    case "shift.cancelled":
      return { label: "Shift cancelled", tone: "muted", detail: `#${num(d, "shift")}` };
    case "shift.filled":
      return { label: "Shift filled", tone: "ok", detail: `#${num(d, "shift")}${r.caregiver ? ` · ${r.caregiver}` : ""}` };
    case "shift.open":
      return { label: "Shift reopened", tone: "warn", detail: `#${num(d, "shift")}` };
    case "shift.offers_sent":
      return { label: "Text offers sent", tone: "info", detail: `#${num(d, "shift")} · ${num(d, "sent") || num(d, "count")} sent` };
    case "caregiver.screened":
      return { label: "Screening recorded", tone: "ok", detail: `${cg} · checked ${num(d, "on")}` };
    case "caregiver.screening_cleared":
      return { label: "Screening cleared", tone: "warn", detail: cg };
    case "connection.requested":
      return { label: "Connection asked", tone: "muted", detail: cg };
    case "connection.accepted":
      return { label: "Connected", tone: "ok", detail: cg };
    case "connection.declined":
      return { label: "Connection declined", tone: "muted", detail: cg };
    case "documents.shared":
      return { label: "Documents shared", tone: "info", detail: `${cg} · ${num(d, "count")} for ${num(d, "days")} days` };
    case "documents.unshared":
      return { label: "Sharing stopped", tone: "warn", detail: cg };
    case "documents.requested":
      return { label: "Documents asked for", tone: "muted", detail: `${cg} · ${num(d, "count")}` };
    case "documents.updated":
      return { label: "Required list changed", tone: "muted", detail: `${num(d, "required")} required` };
    case "documents.reset":
      return { label: "Required list reset", tone: "muted", detail: "" };
    case "roster.imported":
      return { label: "Roster imported", tone: "muted", detail: `${num(d, "added")} added, ${num(d, "skipped")} skipped` };
    case "roster.invited":
      return { label: "Roster invited", tone: "muted", detail: `${num(d, "sent")} invites` };
    case "roster.removed":
      return { label: "Roster entry removed", tone: "muted", detail: "" };
    case "team.invited":
      return { label: "Teammate invited", tone: "muted", detail: num(d, "email") };
    case "caregiver.profile_viewed":
      return { label: "Profile viewed", tone: "muted", detail: cg };
    case "team.removed":
      return { label: "Teammate removed", tone: "muted", detail: num(d, "email") };
    default:
      return { label: r.action, tone: "muted", detail: "" };
  }
}

export async function LiveRecord({ agencyId, timeZone }: { agencyId: string; timeZone: string }) {
  const rows = await agencyRecord(agencyId);
  const when = (d: Date) => new Date(d).toLocaleString("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <>
      <PageHead eyebrow="Your office" title="Record" sub="Every shift, offer, screening date and document change, with who did it and when. Newest first." />
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nothing recorded yet" body="Add a shift or connect a caregiver and it shows up here." action={<ButtonLink href="/app/shifts?new=1">Add a shift</ButtonLink>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th className="px-6 py-3">When</th>
                  <th className="px-4 py-3">What</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const x = describe(r);
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-6 py-3 tabular-nums text-muted">{when(r.at)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={x.tone} dot>
                          {x.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{x.detail}</td>
                      <td className="px-4 py-3 text-muted">{r.who ?? (CAREGIVER_ACTS.has(r.action) && r.caregiver ? r.caregiver : "Cercana")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
