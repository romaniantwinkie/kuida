import Link from "next/link";
import { ArrowRight, CalendarPlus, CheckCircle2, Circle, Clock } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { fmt12 } from "@/lib/time";
import type { Session } from "@/server/auth";
import { listShifts, shiftStats } from "@/server/queries";
import { setupProgress, type SetupProgress } from "@/server/record-queries";

export async function LiveToday({ s }: { s: Session & { agency: NonNullable<Session["agency"]> } }) {
  const [stats, shifts, progress] = await Promise.all([shiftStats(s.agency.id), listShifts(s.agency.id, s.agency.timezone), setupProgress(s.agency.id)]);
  const upcoming = shifts.filter((x) => (x.status === "open" || x.status === "outreach") && !x.past).slice(0, 6);
  const first = (s.user.name ?? "").split(" ")[0];
  const tiles = [
    { label: "Open shifts", value: stats.open, hint: "Not yet covered" },
    { label: "Next 7 days", value: stats.next7, hint: "Scheduled shifts" },
    { label: "Filled", value: stats.filled, hint: "Last 7 days" },
  ];
  return (
    <>
      <PageHead
        eyebrow={s.agency.name}
        title={first ? `Hello, ${first}` : "Today"}
        sub="Your open shifts at a glance."
        action={
          <ButtonLink href="/app/shifts?new=1">
            <CalendarPlus className="size-4" /> New shift
          </ButtonLink>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{t.value}</p>
            <p className="text-xs text-muted">{t.hint}</p>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader title="Open shifts" action={<Link href="/app/shifts" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline">All shifts <ArrowRight className="size-4" /></Link>} />
          {upcoming.length === 0 ? (
            <div className="p-5 text-sm text-muted">
              No open shifts. <Link href="/app/shifts?new=1" className="font-medium text-brand hover:underline">Add one</Link> when a visit needs coverage.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((x) => (
                <li key={x.id}>
                  <Link href={`/app/shifts/${x.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-surface-2">
                  <Clock aria-hidden="true" className="size-4 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{x.area}</p>
                    <p className="text-sm text-muted tabular-nums">
                      {x.dayLabel} · {fmt12(x.start)}–{fmt12(x.end)} · {x.role}
                    </p>
                  </div>
                  <Badge tone="accent" dot>
                    Open
                  </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <GetStarted progress={progress} />
      </div>
    </>
  );
}

/** The five steps from a new office to a shift covered by text, ticked from the office's real data. */
function GetStarted({ progress: p }: { progress: SetupProgress }) {
  const steps = [
    { done: p.verified, label: "License verified", hint: p.verified ? "Caregivers see you as verified" : "We check it within one business day", href: null },
    { done: p.shifts > 0, label: "Add your first shift", hint: "Area, time, role and pay", href: "/app/shifts?new=1" },
    { done: p.connected > 0, label: "Connect caregivers", hint: p.connected ? `${p.connected} connected` : "Import your roster or find caregivers nearby", href: "/app/roster" },
    { done: p.screened > 0, label: "Record a screening date", hint: p.screened ? `${p.screened} screened` : "Open a connected caregiver and add the date", href: "/app/roster" },
    { done: p.offersSent > 0, label: "Send a text offer", hint: "From an open shift, pick who gets it", href: "/app/shifts" },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  if (doneCount === steps.length)
    return (
      <Card className="p-5">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 aria-hidden="true" className="size-5 text-ok" /> Your office is set up
        </p>
        <p className="mt-2 text-sm text-muted">Every offer and reply is in the Record.</p>
        <Link href="/app/compliance" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline">
          Open the Record <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </Card>
    );
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">Get started</p>
        <p className="text-sm tabular-nums text-muted">
          {doneCount} of {steps.length}
        </p>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-surface-2" aria-hidden="true">
        <div className="h-full origin-left rounded-full bg-brand transition-transform duration-300" style={{ transform: `scaleX(${doneCount / steps.length})` }} />
      </div>
      <ol className="mt-4 space-y-1">
        {steps.map((x) => {
          const body = (
            <>
              {x.done ? <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-ok" /> : <Circle aria-hidden="true" className="size-5 shrink-0 text-muted" />}
              <span className="min-w-0">
                <span className={x.done ? "block text-sm text-muted line-through decoration-muted/40" : "block text-sm font-medium"}>{x.label}</span>
                <span className="block text-xs text-muted">{x.hint}</span>
              </span>
              <span className="sr-only">{x.done ? "Done" : "Not done yet"}</span>
            </>
          );
          return (
            <li key={x.label}>
              {x.href && !x.done ? (
                <Link href={x.href} className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                  {body}
                </Link>
              ) : (
                <div className="flex min-h-11 items-center gap-3 px-2 py-1.5">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
