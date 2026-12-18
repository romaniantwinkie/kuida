import Link from "next/link";
import { AlertTriangle, ArrowRight, Bot, Clock, Moon, ShieldAlert, Sparkles, Zap } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Sparkline } from "@/components/sparkline";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ScoreRing } from "@/components/ui/score-ring";
import { CAREGIVERS, clientById, DAYS, SHIFTS, shiftLabel } from "@/lib/data";

import { fillChance, rankForShift } from "@/lib/match";
import { LiveToday } from "@/components/live/live-today";
import { getSession } from "@/server/auth";
import { serverT } from "@/lib/lang-server";
import { demoDay, demoLevel, demoShiftLabel, demoText } from "@/lib/demo-es";

export const metadata = { title: "Today" };

const URGENCY = { now: { label: { en: "Now", es: "Ahora" }, tone: "danger" }, today: { label: { en: "Today", es: "Hoy" }, tone: "warn" }, week: { label: { en: "This week", es: "Esta semana" }, tone: "muted" } } as const;

// Demo week: [filled, open] visits per day.
const WEEK: Array<[number, number]> = [
  [42, 0],
  [39, 3],
  [44, 1],
  [41, 1],
  [40, 0],
  [18, 2],
  [12, 0],
];

const ACTIVITY = [
  { who: "Cercana", text: { en: "Daniel S. is interested in Northgate #1046 Thu 10a–4p (score 91)", es: "A Daniel S. le interesa Northgate #1046 jue 10a–4p (puntaje 91)" }, t: { en: "6:12a", es: "6:12a" }, icon: Zap },
  { who: "Cercana", text: { en: "Caught Rosa V.'s expired CPR and held her back from 2 offers", es: "Detectó la RCP vencida de Rosa V. y la retuvo de 2 ofertas" }, t: { en: "5:40a", es: "5:40a" }, icon: ShieldAlert },
  { who: "Niurka D.", text: { en: "Called out Tue 8a–2p (Northside #1042), sick", es: "Faltará mar 8a–2p (Northside #1042), enferma" }, t: { en: "5:31a", es: "5:31a" }, icon: AlertTriangle },
  { who: "Ana M.", text: { en: "Connected with Yanelis M. about Fri 9a–3p", es: "Se conectó con Yanelis M. para vie 9a–3p" }, t: { en: "Yesterday", es: "Ayer" }, icon: Clock },
];

function FillChance({ shift, lang }: { shift: Parameters<typeof fillChance>[0]; lang: "en" | "es" }) {
  const f = fillChance(shift);
  const tone = f.level === "High" ? "text-ok" : f.level === "Medium" ? "text-warn" : "text-danger";
  return (
    <span className="text-muted">
      {lang === "es" ? "Probabilidad de cubrir" : "Fill chance"}: <b className={tone}>{demoLevel(f.level, lang)}</b> ({f.pct}%) ·{" "}
      {lang === "es"
        ? `${f.total} elegibles, ${f.clean} ${f.clean === 1 ? "buena opción" : "buenas opciones"}`
        : `${f.total} eligible, ${f.clean} strong ${f.clean === 1 ? "match" : "matches"}`}
    </span>
  );
}

export default async function TodayPage() {
  const s = await getSession();
  if (s?.agency) return <LiveToday s={s as Parameters<typeof LiveToday>[0]["s"]} />;
  return <DemoToday />;
}

async function DemoToday() {
  const t = await serverT();
  const lang = t.lang;
  const open = SHIFTS.filter((s) => s.status !== "filled");
  const expiring = CAREGIVERS.flatMap((c) => c.credentials.filter((cr) => cr.expiresInDays <= 30).map((cr) => ({ c, cr })));

  const kpis = [
    { label: t({ en: "Fill rate · 7d", es: "Tasa de cobertura · 7 d" }), value: "97.4%", delta: t({ en: "+2.1 pts", es: "+2.1 pts" }), data: [91, 93, 92, 95, 94, 96, 97.4] },
    { label: t({ en: "Median time to fill", es: "Tiempo medio para cubrir" }), value: "4m 12s", delta: "−38s", data: [9.1, 7.5, 6.8, 6.1, 5.2, 4.9, 4.2] },
    { label: t({ en: "Coordinator calls saved", es: "Llamadas ahorradas" }), value: "63", delta: t({ en: "this week", es: "esta semana" }), data: [4, 9, 8, 12, 10, 11, 9] },
  ];

  return (
    <>
      <PageHead
        eyebrow={t({ en: "Tuesday · Northside office", es: "Martes · Oficina Northside" })}
        title={t({ en: "Good morning, Ana", es: "Buenos días, Ana" })}
        sub={t({ en: `${open.length} shifts need attention. Cercana handled 3 call-outs overnight.`, es: `${open.length} turnos necesitan atención. Cercana manejó 3 ausencias durante la noche.` })}
        action={
          <ButtonLink href="/app/search">
            <Sparkles className="size-4" /> {t({ en: "New shift", es: "Nuevo turno" })}
          </ButtonLink>
        }
      />

      {/* Morning brief */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
            <Moon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{t({ en: "Overnight brief · 9p–7a", es: "Resumen de la noche · 9p–7a" })}</p>
            <p className="mt-2 max-w-3xl leading-relaxed">
              {lang === "es" ? (
                <>
                  <b>Llegaron 3 ausencias.</b> 2 ya tienen cuidadores interesados esperándole (promedio 3m 40s). <b>Northside #1042 mar 8a–2p sigue abierto.</b> Niurka está enferma y
                  el requisito de español reduce el personal a 6. La RCP de Rosa V. venció, así que se retuvo de 2 ofertas.
                </>
              ) : (
                <>
                  <b>3 call-outs came in.</b> 2 already have interested caregivers waiting for you (avg 3m 40s). <b>Northside #1042 Tue 8a–2p is still open.</b> Niurka called out sick and the
                  Spanish-required rule narrows the roster to 6. Rosa V.&apos;s CPR expired, so she was held back from 2 offers.
                </>
              )}
            </p>
          </div>
          <ButtonLink href="/app/shifts/s-1042" variant="inverse" size="sm">
            {t({ en: "Resolve", es: "Resolver" })} <ArrowRight className="size-3.5" />
          </ButtonLink>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-xs font-medium text-muted">{k.label}</p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <div>
                <p className="font-display text-3xl tabular-nums">{k.value}</p>
                <p className="mt-0.5 text-xs font-semibold text-ok">{k.delta}</p>
              </div>
              <Sparkline data={k.data} label={k.label} />
            </div>
          </Card>
        ))}
        <Card className="p-5">
          <p className="text-xs font-medium text-muted">{t({ en: "Compliance watch", es: "Vigilancia de documentos" })}</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{expiring.length}</p>
          <p className="mt-0.5 text-xs text-muted">{t({ en: "credentials expired or expiring ≤30d", es: "credenciales vencidas o por vencer en ≤30 d" })}</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Needs attention */}
        <Card className="xl:col-span-2">
          <CardHeader
            title={t({ en: "Needs attention", es: "Necesita atención" })}
            subtitle={t({ en: "Open shifts and shifts with offers out, most urgent first", es: "Turnos abiertos y con ofertas enviadas, los más urgentes primero" })}
            action={<Link href="/app/shifts" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">{t({ en: "All shifts", es: "Todos los turnos" })}</Link>}
          />
          <ul className="divide-y divide-line">
            {open.map((s) => {
              const c = clientById(s.clientId);
              const top = rankForShift(s).eligible[0];
              const u = URGENCY[s.urgency];
              return (
                <li key={s.id}>
                  <Link href={`/app/shifts/${s.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-surface-2/60">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">
                          {c.alias} · {s.role}
                        </p>
                        <Badge tone={u.tone} dot>
                          {t(u.label)}
                        </Badge>
                        {s.status === "outreach" && <Badge tone="info">{t({ en: "Offers out", es: "Ofertas enviadas" })}</Badge>}
                      </div>
                      <p className="mt-0.5 text-sm text-muted">
                        {demoShiftLabel(s, lang)} · {c.area} · {demoText(s.reason, lang)}
                      </p>
                      <p className="mt-1 text-sm">
                        <FillChance shift={s} lang={lang} />
                      </p>
                    </div>
                    {top && (
                      <div className="hidden items-center gap-2 sm:flex">
                        <div className="text-right">
                          <p className="text-xs text-muted">{t({ en: "Top match", es: "Mejor opción" })}</p>
                          <p className="text-sm font-semibold">
                            {top.caregiver.firstName} {top.caregiver.lastInitial}.
                          </p>
                        </div>
                        <ScoreRing score={top.score} size={38} />
                      </div>
                    )}
                    <ArrowRight className="size-4 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* Activity */}
        <Card>
          <CardHeader title={t({ en: "Activity", es: "Actividad" })} subtitle={t({ en: "What Cercana and your team did", es: "Lo que hicieron Cercana y su equipo" })} />
          <ul className="space-y-4 p-5">
            {ACTIVITY.map((a, i) => (
              <li key={i} className="flex gap-3">
                {a.who === "Cercana" ? (
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
                    <a.icon className="size-4" />
                  </span>
                ) : (
                  <Avatar name={a.who} />
                )}
                <div className="min-w-0">
                  <p className="text-sm leading-snug">{t(a.text)}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {a.who} · {t(a.t)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Week coverage */}
      <Card className="mt-6">
        <CardHeader
          title={t({ en: "This week's coverage", es: "Cobertura de esta semana" })}
          subtitle={t({ en: "Shifts per day · covered vs still open", es: "Turnos por día · cubiertos y aún abiertos" })}
          action={
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-sm bg-brand" /> {t({ en: "Filled", es: "Cubiertos" })}
              </span>
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-sm bg-accent" /> {t({ en: "Open", es: "Abiertos" })}
              </span>
            </div>
          }
        />
        <div className="grid grid-cols-7 gap-2 p-5 sm:gap-4">
          {WEEK.map(([f, o], i) => {
            const max = 46;
            return (
              <div key={i} className="flex flex-col items-center gap-2" title={t({ en: `${DAYS[i]}: ${f} covered, ${o} open`, es: `${demoDay(i, lang)}: ${f} cubiertos, ${o} abiertos` })}>
                <div className="flex h-32 w-full max-w-12 flex-col justify-end gap-[2px]">
                  {o > 0 && <div className="rounded-t bg-accent" style={{ height: `${Math.max(6, (o / max) * 100)}%` }} />}
                  <div className={`bg-brand ${o > 0 ? "rounded-b" : "rounded"}`} style={{ height: `${(f / max) * 100}%` }} />
                </div>
                <p className="text-xs font-semibold">{demoDay(i, lang)}</p>
                <p className={`text-xs tabular-nums ${o ? "font-semibold text-accent" : "text-muted"}`}>{o ? t({ en: `${o} open`, es: `${o} abiertos` }) : "✓"}</p>
              </div>
            );
          })}
        </div>
      </Card>

    </>
  );
}
