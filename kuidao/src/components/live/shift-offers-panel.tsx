"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MessageSquareText } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { sendShiftOffers } from "@/server/actions/offers";
import type { OfferableCaregiver, ShiftOfferRow } from "@/server/offer-queries";

const STATUS: Record<ShiftOfferRow["status"], { label: string; tone: Tone }> = {
  queued: { label: "Sending", tone: "muted" },
  sent: { label: "Waiting for a reply", tone: "info" },
  accepted: { label: "Took the shift", tone: "ok" },
  declined: { label: "Passed", tone: "muted" },
  late: { label: "Replied after it was taken", tone: "muted" },
  closed: { label: "Closed", tone: "muted" },
  failed: { label: "Text didn't go through", tone: "danger" },
};

const SKIP: Record<string, string> = {
  "not-connected": "not connected with your office",
  "not-screened": "not screened yet",
  "no-texts": "texts turned off",
  "already-offered": "already offered",
  "send-failed": "the text didn't go through",
};

// Formatted in the office's time zone so the server and the browser print the same thing.
const time = (d: Date | string | null, timeZone: string) =>
  d ? new Date(d).toLocaleString("en-US", { timeZone, weekday: "short", hour: "numeric", minute: "2-digit" }) : null;

/** Texts an open shift to screened caregivers. The first to reply 1 gets it; the list shows who answered. */
export function ShiftOffersPanel({
  shiftId,
  open,
  approved,
  caregivers,
  offers,
  timeZone,
}: {
  shiftId: string;
  timeZone: string;
  open: boolean;
  approved: boolean;
  caregivers: OfferableCaregiver[];
  offers: ShiftOfferRow[];
}) {
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const offered = new Set(offers.map((o) => o.caregiverId));
  const ready = caregivers.filter((c) => c.screenedOn && c.textsOn && !offered.has(c.caregiverId));
  const notReady = caregivers.filter((c) => (!c.screenedOn || !c.textsOn) && !offered.has(c.caregiverId));
  const taker = offers.find((o) => o.status === "accepted");
  const nameOf = (id: string) => caregivers.find((c) => c.caregiverId === id)?.name ?? "A caregiver";

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const send = () =>
    start(async () => {
      setError(null);
      const r = await sendShiftOffers({ shiftId, caregiverIds: picked });
      const skipped = (r.skipped ?? []).map((x) => `${nameOf(x.caregiverId)}: ${SKIP[x.reason] ?? x.reason}`);
      if (!r.ok) return setError([r.error, ...skipped].join(" "));
      setPicked([]);
      toast(`Shift texted to ${r.sent} ${r.sent === 1 ? "caregiver" : "caregivers"}.`);
      if (skipped.length) setError(`Not sent to ${skipped.join("; ")}.`);
    });

  return (
    <Card>
      <CardHeader
        title="Text offers"
        subtitle={taker ? `${taker.name} took this shift by text.` : "The first caregiver to reply 1 gets the shift. Everyone else hears it's taken."}
      />
      {offers.length > 0 && (
        <ul className="divide-y divide-line">
          {offers.map((o) => (
            <li key={o.caregiverId} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span className="font-medium">{o.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-muted">{time(o.respondedAt, timeZone) ?? time(o.sentAt, timeZone)}</span>
                <Badge tone={STATUS[o.status].tone} dot>
                  {STATUS[o.status].label}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line p-5 first:border-t-0">
        {!approved ? (
          <p className="text-sm text-muted">You can text shift offers once your license is verified.</p>
        ) : !open ? (
          <p className="text-sm text-muted">This shift isn&apos;t open, so no new offers can go out.</p>
        ) : caregivers.length === 0 ? (
          <p className="text-sm text-muted">
            Text offers go to caregivers connected with your office. Connect with someone from the list below first.
          </p>
        ) : (
          <>
            {ready.length > 0 ? (
              <fieldset>
                <legend className="text-sm font-medium">Who should get a text?</legend>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {ready.map((c) => (
                    <li key={c.caregiverId}>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-surface-2">
                        <input type="checkbox" className="size-4 accent-[rgb(var(--brand))]" checked={picked.includes(c.caregiverId)} onChange={() => toggle(c.caregiverId)} />
                        <span className="text-sm">
                          {c.name} <span className="text-muted">· {c.role}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : (
              <p className="text-sm text-muted">Everyone who can get a text has had this offer.</p>
            )}
            {notReady.length > 0 && (
              <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm">
                <p className="font-medium">Can&apos;t get a text yet</p>
                <ul className="mt-1 space-y-1 text-muted">
                  {notReady.map((c) => (
                    <li key={c.caregiverId}>
                      <Link href={`/app/caregivers/${c.caregiverId}`} className="text-ink underline-offset-2 hover:underline">
                        {c.name}
                      </Link>
                      {": "}
                      {!c.screenedOn ? "add the date you checked the Clearinghouse on their profile" : "has texts turned off"}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {error}
              </p>
            )}
            {ready.length > 0 && (
              <Button type="button" className="mt-4" onClick={send} disabled={pending || picked.length === 0}>
                <MessageSquareText className="size-4" />
                {pending ? "Sending…" : picked.length ? `Text the shift to ${picked.length}` : "Text the shift"}
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
