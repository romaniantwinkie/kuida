import Link from "next/link";
import { ArrowRight, CalendarPlus, CheckCircle2, Circle, Clock } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { dayLabel, fmt12 } from "@/lib/time";
import { serverT } from "@/lib/lang-server";
import type { Session } from "@/server/auth";
import { listShifts, shiftStats } from "@/server/queries";
import { setupProgress, type SetupProgress } from "@/server/record-queries";

export async function LiveToday({ s }: { s: Session & { agency: NonNullable<Session["agency"]> } }) {
  const [stats, shifts, progress, t] = await Promise.all([shiftStats(s.agency.id), listShifts(s.agency.id, s.agency.timezone), setupProgress(s.agency.id), serverT()]);
  const upcoming = shifts.filter((x) => (x.status === "open" || x.status === "outreach") && !x.past).slice(0, 6);
  const first = (s.user.name ?? "").split(" ")[0];
  const tiles = [
    { label: t({ en: "Open shifts", es: "Turnos abiertos" }), value: stats.open, hint: t({ en: "Not yet covered", es: "Sin cubrir todavía" }) },
    { label: t({ en: "Next 7 days", es: "Próximos 7 días" }), value: stats.next7, hint: t({ en: "Scheduled shifts", es: "Turnos programados" }) },
    { label: t({ en: "Filled", es: "Cubiertos" }), value: stats.filled, hint: t({ en: "Last 7 days", es: "Últimos 7 días" }) },
  ];
  return (
    <>
      <PageHead
        eyebrow={s.agency.name}
        title={first ? t({ en: `Hello, ${first}`, es: `Hola, ${first}` }) : t({ en: "Today", es: "Hoy" })}
        sub={t({ en: "Your open shifts at a glance.", es: "Sus turnos abiertos de un vistazo." })}
        action={
          <ButtonLink href="/app/shifts?new=1">
            <CalendarPlus aria-hidden="true" className="size-4" /> {t({ en: "New shift", es: "Nuevo turno" })}
          </ButtonLink>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((x) => (
          <Card key={x.label} className="p-5">
            <p className="text-sm text-muted">{x.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{x.value}</p>
            <p className="text-xs text-muted">{x.hint}</p>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader
            title={t({ en: "Open shifts", es: "Turnos abiertos" })}
            action={
              <Link href="/app/shifts" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline">
                {t({ en: "All shifts", es: "Todos los turnos" })} <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            }
          />
          {upcoming.length === 0 ? (
            <div className="p-5 text-sm text-muted">
              {t({ en: "No open shifts. ", es: "No hay turnos abiertos. " })}
              <Link href="/app/shifts?new=1" className="font-medium text-brand hover:underline">
                {t({ en: "Add one", es: "Agregue uno" })}
              </Link>
              {t({ en: " when a visit needs coverage.", es: " cuando una visita necesite cobertura." })}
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
                      {dayLabel(x.date, t.lang)} · {fmt12(x.start)}–{fmt12(x.end)} · {x.role}
                    </p>
                  </div>
                  <Badge tone={x.status === "outreach" ? "info" : "accent"} dot>
                    {x.status === "outreach" ? t({ en: "Offers out", es: "Ofertas enviadas" }) : t({ en: "Open", es: "Abierto" })}
                  </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <GetStarted progress={progress} t={t} />
      </div>
    </>
  );
}

/** The five steps from a new office to a shift covered by text, ticked from the office's real data. */
function GetStarted({ progress: p, t }: { progress: SetupProgress; t: <T>(c: { en: T; es: T }) => T }) {
  const steps = [
    {
      done: p.verified,
      label: t({ en: "License verified", es: "Licencia verificada" }),
      hint: p.verified ? t({ en: "Caregivers see you as verified", es: "Los cuidadores le ven como agencia verificada" }) : t({ en: "We check it within one business day", es: "La revisamos en un día hábil" }),
      href: null,
    },
    { done: p.shifts > 0, label: t({ en: "Add your first shift", es: "Agregue su primer turno" }), hint: t({ en: "Area, time, role and pay", es: "Zona, horario, puesto y pago" }), href: "/app/shifts?new=1" },
    {
      done: p.connected > 0,
      label: t({ en: "Connect caregivers", es: "Conéctese con cuidadores" }),
      hint: p.connected ? t({ en: `${p.connected} connected`, es: `${p.connected} conectados` }) : t({ en: "Import your roster or find caregivers nearby", es: "Importe su personal o busque cuidadores cerca" }),
      href: "/app/roster",
    },
    {
      done: p.screened > 0,
      label: t({ en: "Record a screening date", es: "Anote una fecha de verificación" }),
      hint: p.screened ? t({ en: `${p.screened} screened`, es: `${p.screened} verificados` }) : t({ en: "Open a connected caregiver and add the date", es: "Abra un cuidador conectado y agregue la fecha" }),
      href: "/app/roster",
    },
    { done: p.offersSent > 0, label: t({ en: "Send a shift offer", es: "Envíe una oferta de turno" }), hint: t({ en: "From an open shift, pick who gets it", es: "Desde un turno abierto, elija quién la recibe" }), href: "/app/shifts" },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  if (doneCount === steps.length)
    return (
      <Card className="p-5">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 aria-hidden="true" className="size-5 text-ok" /> {t({ en: "Your office is set up", es: "Su oficina está lista" })}
        </p>
        <p className="mt-2 text-sm text-muted">{t({ en: "Every offer and answer is in the Record.", es: "Cada oferta y cada respuesta quedan en el Registro." })}</p>
        <Link href="/app/compliance" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline">
          {t({ en: "Open the Record", es: "Abrir el Registro" })} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </Card>
    );
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">{t({ en: "Get started", es: "Primeros pasos" })}</p>
        <p className="text-sm tabular-nums text-muted">{t({ en: `${doneCount} of ${steps.length}`, es: `${doneCount} de ${steps.length}` })}</p>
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
              <span className="sr-only">{x.done ? t({ en: "Done", es: "Hecho" }) : t({ en: "Not done yet", es: "Pendiente" })}</span>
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
