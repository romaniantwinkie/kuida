"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { recordLicenseCheck, type AgencyToCheck } from "@/server/actions/admin";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Waiting for a check", tone: "info" },
  approved: { label: "Verified", tone: "ok" },
  suspended: { label: "Paused", tone: "warn" },
};

const OUTCOMES = [
  { id: "verified", label: "Verified", hint: "Active license, name matches. Approves the office." },
  { id: "not_found", label: "Not found", hint: "No record for this number. Keeps it waiting, or pauses a verified office." },
  { id: "mismatch", label: "Doesn't match", hint: "The record names another business or type. Same effect as not found." },
  { id: "expired", label: "Expired", hint: "Pauses the office." },
  { id: "revoked", label: "Revoked", hint: "Pauses the office." },
] as const;
type Outcome = (typeof OUTCOMES)[number]["id"];

// A fixed zone keeps server and browser output identical. Cercana's staff work in Miami.
const day = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }) : null);
const isoDay = (iso: string | null) => (iso ? day(`${iso}T12:00:00Z`) : null);

function CheckForm({ a, onDone }: { a: AgencyToCheck; onDone: () => void }) {
  const toast = useToast();
  const [outcome, setOutcome] = useState<Outcome>("verified");
  const [v, setV] = useState({ licenseNumber: a.licenseNumber, licenseType: "", licensedName: "", expiresOn: "", source: "", note: "" });
  const [err, setErr] = useState<{ field?: string; error: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    if (err?.field === k) setErr(null);
  };
  const fieldErr = (k: string) => (err?.field === k ? err.error : null);
  const input = "min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm aria-[invalid=true]:border-danger";

  const field = (k: keyof typeof v, label: string, opts: { type?: string; hint?: string; required?: boolean } = {}) => (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">
        {label}
        {!opts.required && <span className="font-normal text-muted"> (optional)</span>}
      </span>
      <input type={opts.type ?? "text"} value={v[k]} onChange={set(k)} className={input} aria-invalid={fieldErr(k) ? true : undefined} />
      {fieldErr(k) ? <span className="text-danger">{fieldErr(k)}</span> : opts.hint && <span className="text-xs text-muted">{opts.hint}</span>}
    </label>
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (outcome === "verified" && !v.expiresOn) return setErr({ field: "expiresOn", error: "Enter the expiry date the state shows." });
    start(async () => {
      const opt = (x: string) => x.trim() || undefined;
      const r = await recordLicenseCheck({
        agencyId: a.id,
        outcome,
        licenseNumber: v.licenseNumber.trim(),
        licenseType: opt(v.licenseType),
        licensedName: opt(v.licensedName),
        expiresOn: opt(v.expiresOn),
        source: opt(v.source),
        note: opt(v.note),
      });
      if (!r.ok) return setErr({ field: r.field, error: r.error });
      toast(`${a.name}: check recorded. Status is now ${STATUS[r.status ?? ""]?.label.toLowerCase() ?? r.status}.`);
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4 border-t border-line p-5">
      <fieldset>
        <legend className="text-sm font-medium">What the state shows</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {OUTCOMES.map((o) => (
            <label key={o.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm", outcome === o.id ? "border-brand bg-brand-soft/60" : "border-line")}>
              <input type="radio" name={`outcome-${a.id}`} className="mt-0.5 size-4 accent-[rgb(var(--brand))]" checked={outcome === o.id} onChange={() => setOutcome(o.id)} />
              <span>
                <span className="font-medium">{o.label}</span>
                <span className="block text-xs text-muted">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("licenseNumber", "License number", { required: true })}
        {field("expiresOn", "Expires on", { type: "date", required: outcome === "verified", hint: outcome === "verified" ? "Needed to verify." : undefined })}
        {field("licenseType", "License type", { hint: "As the state lists it, like Nurse Registry." })}
        {field("licensedName", "Name on the license")}
        {field("source", "Where you checked", { hint: "Like the state's license lookup." })}
      </div>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">
          Note <span className="font-normal text-muted">(optional, staff only)</span>
        </span>
        <textarea value={v.note} onChange={set("note")} rows={2} maxLength={500} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
      </label>
      {err && !err.field && (
        <p role="alert" className="text-sm text-danger">
          {err.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          <ShieldCheck className="size-4" /> {pending ? "Saving…" : "Record check"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** One row per office to check, each with its own record form. */
export function LicenseCheckList({ agencies }: { agencies: AgencyToCheck[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (agencies.length === 0) {
    return <EmptyState icon={ShieldCheck} title="Nothing to check" body="No office is waiting for a check, and no license expires in the next 60 days." />;
  }
  return (
    <ul className="space-y-3">
      {agencies.map((a) => {
        const open = openId === a.id;
        const st = STATUS[a.status] ?? { label: a.status, tone: "muted" as Tone };
        return (
          <li key={a.id}>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{a.name}</h2>
                    <Badge tone={st.tone} dot>
                      {st.label}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {a.agencyType} · {a.licenseState ?? "State not set"} license {a.licenseNumber}
                    {a.licenseExpiresOn ? ` · expires ${isoDay(a.licenseExpiresOn)}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Owner {a.owner} · signed up {day(a.createdAt)} · {a.lastCheckedAt ? `last checked ${day(a.lastCheckedAt)}` : "never checked"}
                  </p>
                  {a.statusReason && <p className="mt-2 text-sm">{a.statusReason}</p>}
                </div>
                <Button type="button" variant={open ? "ghost" : "secondary"} aria-expanded={open} onClick={() => setOpenId(open ? null : a.id)}>
                  Record check <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                </Button>
              </div>
              {open && <CheckForm a={a} onDone={() => setOpenId(null)} />}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
