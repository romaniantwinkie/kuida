"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, EyeOff, FileCheck2, Gauge, Languages, MapPinned, MessageSquareText, ScrollText, ShieldCheck } from "lucide-react";
import { HeroDemo } from "@/components/hero-demo";
import { FindCaregiversDemo } from "@/components/home-demos";
import { FoundingOfferBanner } from "@/components/founding-offer";
import { PricingCards } from "@/components/pricing-cards";
import { ButtonLink } from "@/components/ui/button";
import { BookDemo } from "@/components/home/book-demo";
import { HeroTimeline } from "@/components/home/hero-timeline";
import { LiveStatus } from "@/components/home/live-status";
import { ProductClips, type Clip } from "@/components/home/product-clips";
import { SectionLabel } from "@/components/home/section-label";
import { InlinePin } from "@/components/illustrations";
import { FOUNDING_OFFER } from "@/lib/product";
import { useT } from "@/lib/i18n";

type Copy = { en: string; es: string };

/** What the live product does today. Nothing on this page describes a feature that isn't built. */
const FEATURES: { icon: typeof Gauge; title: Copy; body: Copy; wide?: boolean; demo?: "score" | "vault" }[] = [
  {
    icon: Gauge,
    title: { en: "A score you can explain", es: "Una calificación que puede explicar" },
    body: {
      en: "Every caregiver gets a score out of 100. Open it to see the points: availability, distance, language, role, whether they already work with you and whether their documents are ready.",
      es: "Cada cuidador recibe una calificación sobre 100. Ábrala y vea los puntos: disponibilidad, distancia, idioma, cargo, si ya trabaja con ustedes y si sus documentos están listos.",
    },
    wide: true,
    demo: "score",
  },
  {
    icon: MessageSquareText,
    title: { en: "Offers by text", es: "Ofertas por texto" },
    body: {
      en: "Pick who gets the shift offer. Each caregiver gets it in their language, by text or app alert. The first to reply 1 or tap Take the shift gets it, and the rest are told it's closed.",
      es: "Elija a quién le llega la oferta. Cada cuidador la recibe en su idioma, por texto o alerta de la app. El primero que responde 1 o toca Tomar el turno se queda con él, y a los demás se les avisa que se cerró.",
    },
  },
  {
    icon: ShieldCheck,
    title: { en: "Screened before contact", es: "Revisados antes del contacto" },
    body: {
      en: "Only caregivers you've marked as screened, with the date of their last check, can get a text offer from you.",
      es: "Solo los cuidadores que usted marcó como revisados, con la fecha de su última verificación, pueden recibir una oferta por texto.",
    },
  },
  {
    icon: BadgeCheck,
    title: { en: "Licensed offices only", es: "Solo oficinas con licencia" },
    body: {
      en: "We check every office's state license before it can contact anyone, so caregivers know an offer is real.",
      es: "Verificamos la licencia estatal de cada oficina antes de que pueda contactar a alguien, así los cuidadores saben que la oferta es real.",
    },
  },
  {
    icon: FileCheck2,
    title: { en: "Your checklist, already filled", es: "Su lista de documentos, ya completa" },
    body: {
      en: "Set the documents your office asks for once. Caregivers keep theirs in a vault on their phone and share your whole list in one tap, with expiry dates you can see.",
      es: "Defina una vez los documentos que pide su oficina. Los cuidadores guardan los suyos en una bóveda en el teléfono y le comparten toda la lista de un toque, con las fechas de vencimiento a la vista.",
    },
    wide: true,
    demo: "vault",
  },
  {
    icon: Languages,
    title: { en: "English and Spanish, everywhere", es: "Inglés y español, en todo" },
    body: {
      en: "The console, the texts and the caregiver app all work in both. Each person sees one language, never a mix.",
      es: "La consola, los textos y la app del cuidador funcionan en los dos. Cada persona ve un solo idioma, nunca mezclados.",
    },
  },
];

const SCORE: [Copy, number, number][] = [
  [{ en: "Availability", es: "Disponible" }, 30, 30],
  [{ en: "Distance", es: "Distancia" }, 18, 20],
  [{ en: "Language", es: "Idioma" }, 15, 15],
  [{ en: "Role", es: "Cargo" }, 15, 15],
  [{ en: "Works with you", es: "Con ustedes" }, 10, 10],
  [{ en: "Documents", es: "Documentos" }, 8, 10],
];

const STEPS = [
  {
    icon: CalendarClock,
    title: { en: "Post the shift", es: "Publique el turno" },
    body: {
      en: "Area, ZIP, time, role and pay. Nothing about the client. It takes less than a minute from a call-out.",
      es: "Zona, código postal, hora, cargo y pago. Nada sobre el cliente. Toma menos de un minuto cuando alguien falla.",
    },
  },
  {
    icon: Gauge,
    title: { en: "See who fits", es: "Vea quién encaja" },
    body: {
      en: "Cercana leaves out anyone who can't take it, then ranks your roster and the verified caregivers nearby, with the reasons.",
      es: "Cercana descarta a quien no puede tomarlo y ordena a su equipo y a los cuidadores verificados cercanos, con las razones.",
    },
  },
  {
    icon: MessageSquareText,
    title: { en: "Text the offer", es: "Envíe la oferta por texto" },
    body: {
      en: "The first to reply 1 or tap Take the shift gets it. You get an email, send them the visit details and schedule it in your own system.",
      es: "El primero que responde 1 o toca Tomar el turno se lo queda. Usted recibe un correo, le envía los detalles de la visita y la agenda en su propio sistema.",
    },
  },
];

const CLIPS: { id: string; title: Copy; caption: Copy; wide?: boolean }[] = [
  { id: "new-shift", title: { en: "Post a shift", es: "Publicar un turno" }, caption: { en: "Area, time, role and pay. Nothing about the client.", es: "Zona, hora, cargo y pago. Nada sobre el cliente." } },
  { id: "match", title: { en: "Ranked, with the reasons", es: "Ordenados, con las razones" }, caption: { en: "Open any score to see the points behind it.", es: "Abra cualquier calificación para ver sus puntos." }, wide: true },
  { id: "search", title: { en: "Search around an address", es: "Buscar alrededor de una dirección" }, caption: { en: "Everyone who can take it, on a real map.", es: "Todos los que pueden tomarlo, en un mapa real." }, wide: true },
  { id: "caregiver", title: { en: "The caregiver's side", es: "Lo que ve el cuidador" }, caption: { en: "Offers and documents, in English or Spanish.", es: "Ofertas y documentos, en inglés o español." } },
  { id: "vault", title: { en: "Documents, shared by choice", es: "Documentos, compartidos a su gusto" }, caption: { en: "Caregivers choose which office sees what.", es: "El cuidador decide qué oficina ve qué." }, wide: true },
];

const RECORD: [string, string, Copy, string][] = [
  ["05:31:04", "shift.created", { en: "#1042 · Little Havana 33135 · Tue 8–2", es: "#1042 · Little Havana 33135 · mar 8–2" }, "rosa@mangrove"],
  ["05:33:12", "offer.sent", { en: "#1042 → 3 caregivers · 2 ES, 1 EN", es: "#1042 → 3 cuidadores · 2 ES, 1 EN" }, "rosa@mangrove"],
  ["05:35:40", "offer.declined", { en: "Xiomara R. · replied “2”", es: "Xiomara R. · respondió “2”" }, "sms"],
  ["05:36:02", "offer.accepted", { en: "Lázaro P. · replied “1”", es: "Lázaro P. · respondió “1”" }, "sms"],
  ["05:36:02", "offer.closed", { en: "Niurka D. · told it was taken", es: "Niurka D. · avisada que se tomó" }, "cercana"],
  ["05:36:03", "shift.filled", { en: "#1042 · email sent to the office", es: "#1042 · correo enviado a la oficina" }, "cercana"],
];

const STORED: Copy[] = [
  { en: "Neighborhood and ZIP of the visit", es: "Barrio y código postal de la visita" },
  { en: "A pin rounded to about 1 km", es: "Un punto aproximado, a cerca de 1 km" },
  { en: "Time, role, pay and experience needed", es: "Hora, cargo, pago y experiencia requerida" },
  { en: "Who changed what, and when", es: "Quién cambió qué, y cuándo" },
];
const NEVER: Copy[] = [
  { en: "Client names or home addresses", es: "Nombres o direcciones de clientes" },
  { en: "Diagnoses, medications or care notes", es: "Diagnósticos, medicamentos o notas de cuidado" },
  { en: "Insurance or Medicaid numbers", es: "Números de seguro o de Medicaid" },
  { en: "Caregivers' Social Security numbers or bank details", es: "Seguro Social o datos bancarios de los cuidadores" },
];

const FAQ: [Copy, Copy][] = [
  [
    { en: "Is Cercana a nurse registry or a staffing agency?", es: "¿Cercana es un registro de enfermería o una agencia de personal?" },
    {
      en: "No. Cercana is software. Caregivers contract with your licensed agency, never with us, and we don't set pay or employ anyone.",
      es: "No. Cercana es software. Los cuidadores tienen contrato con su agencia, nunca con nosotros, y no fijamos el pago ni empleamos a nadie.",
    },
  ],
  [
    { en: "Does Cercana schedule visits?", es: "¿Cercana agenda las visitas?" },
    {
      en: "No. Cercana finds who can cover a shift and texts them the offer. You schedule the visit, and track it (including EVV), in your own system.",
      es: "No. Cercana encuentra quién puede cubrir un turno y le envía la oferta. Usted agenda la visita, y la controla (incluido el EVV), en su propio sistema.",
    },
  ],
  [
    { en: "Do caregivers need to download an app?", es: "¿Los cuidadores tienen que descargar una app?" },
    {
      en: "No download needed. Offers come by text (reply 1 or 2) or as an alert from the Cercana app, which they add to their home screen from the browser. Caregivers choose how they hear from you, keep their documents in the app and choose who sees them.",
      es: "No hace falta descargar nada. Las ofertas llegan por texto (responden 1 o 2) o como alerta de la app de Cercana, que agregan a la pantalla de inicio desde el navegador. Los cuidadores eligen cómo reciben sus ofertas, guardan sus documentos en la app y eligen quién los ve.",
    },
  ],
  [
    { en: "Do you work outside South Florida?", es: "¿Trabajan fuera del sur de la Florida?" },
    {
      en: "Yes. We started in Miami-Dade and Broward, and any licensed agency in the US can create an office. Matches depend on caregivers near your visits.",
      es: "Sí. Empezamos en Miami-Dade y Broward, y cualquier agencia con licencia en EE. UU. puede crear su oficina. Los resultados dependen de los cuidadores cerca de sus visitas.",
    },
  ],
  [
    { en: "What is the founding offer?", es: "¿Qué es la oferta de fundadores?" },
    {
      en: `The first ${FOUNDING_OFFER.agencies} agencies get ${FOUNDING_OFFER.freeMonths} months free, with every feature. No card is needed to start, and you can cancel any time.`,
      es: `Las primeras ${FOUNDING_OFFER.agencies} agencias tienen ${FOUNDING_OFFER.freeMonths} meses gratis, con todas las funciones. No hace falta tarjeta para empezar y puede cancelar cuando quiera.`,
    },
  ],
];

const FACTS: Copy[] = [
  { en: "No patient data, ever", es: "Nunca datos de pacientes" },
  { en: "English and Spanish", es: "Inglés y español" },
  { en: "No passwords: one-time email codes", es: "Sin contraseñas: códigos por correo" },
  { en: "Free for caregivers, always", es: "Gratis para cuidadores, siempre" },
];

export function AgencyHome({ spots, nearMiami, live, city, tz }: { spots: number | null; nearMiami: number | null; live: boolean; city: string; tz: string }) {
  const t = useT();
  const clips: Clip[] = CLIPS.map((c) => ({ id: c.id, title: t(c.title), caption: t(c.caption), wide: c.wide }));
  const status =
    nearMiami != null && nearMiami > 0
      ? t({ en: `${nearMiami} open ${nearMiami === 1 ? "shift" : "shifts"} on Cercana within 15 mi`, es: `${nearMiami} ${nearMiami === 1 ? "turno abierto" : "turnos abiertos"} en Cercana a 15 millas` })
      : live
        ? t({ en: "Founding offices are joining now", es: "Las oficinas fundadoras se están uniendo" })
        : t({ en: "Demo office", es: "Oficina de prueba" });

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 text-sm font-medium text-brand">
              <MapPinned aria-hidden="true" className="size-4 shrink-0" />
              {t({ en: "For licensed home care agencies in Miami-Dade and Broward", es: "Para agencias de cuidado en casa con licencia en Miami-Dade y Broward" })}
            </p>
            <h1 className="mt-6 font-display text-[40px] leading-[1.1] sm:text-6xl">
              {t({ en: "Cover the call-out ", es: "Cubra la ausencia " })}
              <span className="whitespace-nowrap">
                <InlinePin />
                {t({ en: "before 6 AM.", es: "antes de las 6." })}
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              {t({
                en: "Cercana shows who on your roster, and who nearby, can take the shift, ranked with the reasons. Send the offer in English or Spanish, by text or app alert. The first to say yes takes it.",
                es: "Cercana le muestra quién de su equipo, y quién cerca, puede tomar el turno, en orden y con las razones. Envíeles la oferta en inglés o español, por texto o alerta de la app. El primero que dice que sí se lo queda.",
              })}
            </p>
            <LiveStatus className="mt-5" city={city} tz={tz} detail={status} />
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/signup/agency" size="lg">
                {t({ en: "Create your office", es: "Cree su oficina" })} <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
              <ButtonLink href="/app" size="lg" variant="secondary">
                {t({ en: "Try the demo office", es: "Pruebe la oficina de prueba" })}
              </ButtonLink>
            </div>
            <HeroTimeline className="mt-10 border-t border-line pt-6" />
          </div>
          <HeroDemo />
        </div>
      </section>

      {/* Facts strip: static, no scrolling. */}
      <section aria-label={t({ en: "At a glance", es: "En resumen" })} className="border-y border-brand bg-brand text-brand-ink">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-2 px-4 py-4 text-sm font-medium sm:px-6 md:grid-cols-4">
          {FACTS.map((f) => (
            <li key={f.en} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand-ink/70" />
              {t(f)}
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel n={1}>{t({ en: "How it works", es: "Cómo funciona" })}</SectionLabel>
              <h2 className="mt-3 font-display text-4xl tracking-tight">{t({ en: "Post. See who fits. Text.", es: "Publique. Vea quién encaja. Envíe." })}</h2>
            </div>
            <Link href="/app/shifts/s-1042" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline">
              {t({ en: "Open a shift in the demo office", es: "Abra un turno en la oficina de prueba" })} <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title.en} className="bg-surface p-6 md:p-8">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">{i + 1}</span>
                  <s.icon aria-hidden="true" className="size-5 text-brand" strokeWidth={1.8} />
                </div>
                <h3 className="mt-8 text-2xl font-semibold tracking-tight">{t(s.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t(s.body)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Product */}
      <section id="product" className="scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <SectionLabel n={2}>{t({ en: "Product", es: "Producto" })}</SectionLabel>
          <h2 className="mt-3 max-w-2xl font-display text-4xl tracking-tight">
            {t({ en: "Matches you can explain, and offers you don't have to phone in.", es: "Candidatos que puede explicar, y ofertas sin pasarse la mañana llamando." })}
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {FEATURES.map((f) => (
              <article key={f.title.en} className={`flex flex-col rounded-2xl border border-line bg-bg p-6 ${f.wide ? "md:col-span-2" : ""}`}>
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                  <f.icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
                </span>
                <h3 className="mt-5 font-semibold">{t(f.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t(f.body)}</p>
                {f.demo === "score" && (
                  <div className="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-6">
                    {SCORE.map(([l, p, m]) => (
                      <div key={l.en}>
                        <p className="truncate text-xs text-muted">{t(l)}</p>
                        <div className="mt-1 h-1.5 rounded-full bg-surface-2" aria-hidden="true">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${(p / m) * 100}%` }} />
                        </div>
                        <p className="mt-1 text-xs font-semibold tabular-nums">
                          {p}/{m}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {f.demo === "vault" && (
                  <div className="mt-5 grid gap-2 rounded-xl border border-line bg-surface p-4 text-sm sm:grid-cols-2">
                    <p className="text-xs text-muted sm:col-span-2">
                      <b className="text-ink">Xiomara R.</b>{" "}
                      {t({ en: "shared 7 of the 8 documents you ask for · view-only · logged", es: "compartió 7 de los 8 documentos que usted pide · solo lectura · registrado" })}
                    </p>
                    {[
                      { en: "HHA certificate", es: "Certificado HHA" },
                      { en: "Physical exam", es: "Examen físico" },
                      { en: "Level 2 background check", es: "Antecedentes nivel 2" },
                      { en: "HIV/AIDS training", es: "Curso de VIH/SIDA" },
                    ].map((d) => (
                      <p key={d.en} className="flex items-center gap-2 rounded-lg bg-ok/10 px-3 py-2 text-xs font-medium text-ok">
                        <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0" /> {t(d)}
                      </p>
                    ))}
                    <p className="flex items-center gap-2 rounded-lg bg-warn/10 px-3 py-2 text-xs font-medium text-warn sm:col-span-2">
                      <CalendarClock aria-hidden="true" className="size-3.5 shrink-0" />
                      {t({ en: "CPR card expires in 21 days", es: "La tarjeta de CPR vence en 21 días" })}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Map */}
      <section id="map" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <SectionLabel n={3}>{t({ en: "Find caregivers", es: "Buscar cuidadores" })}</SectionLabel>
            <h2 className="mt-3 font-display text-4xl tracking-tight">{t({ en: "See who's free near the visit.", es: "Vea quién está libre cerca de la visita." })}</h2>
            <p className="mt-3 text-muted">
              {t({
                en: "Enter the visit address. Cercana plots everyone who can take it, ranked and explained. The address is only used for the search and isn't saved.",
                es: "Escriba la dirección de la visita. Cercana muestra en el mapa a todos los que pueden tomarlo, en orden y con las razones. La dirección solo se usa para buscar y no se guarda.",
              })}
            </p>
          </div>
          <div className="mt-10">
            <FindCaregiversDemo />
          </div>
        </div>
      </section>

      {/* Clips */}
      <section id="see-it" className="border-t border-line">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <SectionLabel n={4}>{t({ en: "See it work", es: "Véalo funcionar" })}</SectionLabel>
          <h2 className="mt-3 max-w-2xl font-display text-4xl tracking-tight">{t({ en: "Short clips from the demo office.", es: "Videos cortos de la oficina de prueba." })}</h2>
          <div className="mt-10">
            <ProductClips clips={clips} />
          </div>
        </div>
      </section>

      {/* Record */}
      <section id="record" className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
          <div>
            <SectionLabel n={5}>{t({ en: "Record", es: "Registro" })}</SectionLabel>
            <h2 className="mt-3 font-display text-4xl tracking-tight">{t({ en: "Ready when the surveyor asks.", es: "Listo cuando pregunte el inspector." })}</h2>
            <p className="mt-4 leading-relaxed text-muted">
              {t({
                en: "Every shift change, offer, reply and document view is kept with who did it and when. When someone asks how a shift was covered, you open the record.",
                es: "Cada cambio de turno, oferta, respuesta y documento visto queda guardado con quién lo hizo y cuándo. Si le preguntan cómo se cubrió un turno, abre el registro.",
              })}
            </p>
            <ul className="mt-6 space-y-2 text-sm">
              {[
                { en: "Who, what and when for every action", es: "Quién, qué y cuándo en cada acción" },
                { en: "The screening date behind every offer", es: "La fecha de revisión detrás de cada oferta" },
                { en: "Every reply kept with the shift", es: "Cada respuesta guardada con el turno" },
              ].map((x) => (
                <li key={x.en} className="flex items-center gap-2">
                  <ScrollText aria-hidden="true" className="size-4 shrink-0 text-ok" /> {t(x)}
                </li>
              ))}
            </ul>
          </div>
          <figure className="overflow-hidden rounded-2xl border border-line bg-bg font-mono text-xs">
            <figcaption className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-muted">
              <span>{t({ en: "shift #1042 · record", es: "turno #1042 · registro" })}</span>
              <span>{t({ en: "example", es: "ejemplo" })}</span>
            </figcaption>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <tbody>
                  {RECORD.map(([time, a, d, who], i) => (
                    <tr key={i} className={i === RECORD.length - 1 ? "bg-ok/10" : "border-b border-line/70"}>
                      <td className="px-4 py-2.5 tabular-nums text-muted">{time}</td>
                      <td className={`px-2 py-2.5 ${a === "shift.filled" || a === "offer.accepted" ? "text-ok" : a === "offer.declined" || a === "offer.closed" ? "text-muted" : "text-brand"}`}>{a}</td>
                      <td className="px-2 py-2.5 text-ink">{t(d)}</td>
                      <td className="px-4 py-2.5 text-right text-muted">{who}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-4 py-3 text-muted">
              {t({ en: "Filled in 5 minutes · no client name, address or health detail in the record", es: "Cubierto en 5 minutos · sin nombre, dirección ni datos de salud del cliente" })}
            </p>
          </figure>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <SectionLabel n={6}>{t({ en: "Privacy", es: "Privacidad" })}</SectionLabel>
          <h2 className="mt-3 max-w-2xl font-display text-4xl tracking-tight">{t({ en: "No patient data. Ever.", es: "Nunca datos de pacientes." })}</h2>
          <p className="mt-3 max-w-2xl text-muted">
            {t({
              en: "Cercana covers visits without knowing who the visit is for. Client details stay in your system, and you share the address with the caregiver who takes the shift.",
              es: "Cercana cubre visitas sin saber para quién son. Los datos del cliente se quedan en su sistema y usted le da la dirección al cuidador que toma el turno.",
            })}
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="font-semibold">{t({ en: "What a shift holds", es: "Lo que guarda un turno" })}</p>
              <ul className="mt-4 space-y-3 text-sm">
                {STORED.map((x) => (
                  <li key={x.en} className="flex gap-3">
                    <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" /> {t(x)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="flex items-center gap-2 font-semibold">
                <EyeOff aria-hidden="true" className="size-4 text-muted" />
                {t({ en: "What Cercana never keeps", es: "Lo que Cercana nunca guarda" })}
              </p>
              <ul className="mt-4 space-y-3 text-sm text-muted">
                {NEVER.map((x) => (
                  <li key={x.en} className="flex gap-3">
                    <span aria-hidden="true" className="mt-[9px] h-0.5 w-2.5 shrink-0 rounded-full bg-danger" /> {t(x)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="text-center">
            <div className="flex justify-center">
              <SectionLabel n={7}>{t({ en: "Pricing", es: "Precios" })}</SectionLabel>
            </div>
            <h2 className="mt-3 font-display text-4xl tracking-tight">{t({ en: "One price per location.", es: "Un precio por oficina." })}</h2>
          </div>
          <FoundingOfferBanner className="mt-10" spotsLeft={spots} />
          <div className="mt-10">
            <PricingCards showComing={false} />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-3">
          <div>
            <p className="eyebrow">{t({ en: "Questions", es: "Preguntas" })}</p>
            <h2 className="mt-3 font-display text-3xl tracking-tight">{t({ en: "What offices ask first.", es: "Lo primero que preguntan las oficinas." })}</h2>
          </div>
          <div className="divide-y divide-line md:col-span-2">
            {FAQ.map(([q, a]) => (
              <details key={q.en} className="group py-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {t(q)}
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{t(a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Book a call */}
      <section id="demo" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
          <div>
            <SectionLabel n={8}>{t({ en: "Talk to us", es: "Hable con nosotros" })}</SectionLabel>
            <h2 className="mt-3 font-display text-4xl tracking-tight">{t({ en: "Book a 15-minute call.", es: "Reserve una llamada de 15 minutos." })}</h2>
            <p className="mt-3 text-muted">
              {t({
                en: "We'll walk through a real call-out with your roster size in mind, in English or Spanish. No slides.",
                es: "Repasamos una ausencia real pensando en el tamaño de su equipo, en inglés o en español. Sin presentaciones.",
              })}
            </p>
          </div>
          <BookDemo live={live} />
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 rounded-3xl bg-ink px-8 py-12 text-bg sm:px-14">
          <div>
            <h2 className="max-w-xl font-display text-4xl tracking-tight">{t({ en: "Tomorrow's call-out, covered.", es: "La ausencia de mañana, cubierta." })}</h2>
            <p className="mt-3 max-w-lg text-bg/70">
              {t({
                en: `Set up your office in ten minutes with your state license number. Free for ${FOUNDING_OFFER.freeMonths} months for the first ${FOUNDING_OFFER.agencies} agencies.`,
                es: `Cree su oficina en diez minutos con su número de licencia estatal. Gratis por ${FOUNDING_OFFER.freeMonths} meses para las primeras ${FOUNDING_OFFER.agencies} agencias.`,
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup/agency" className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-full bg-bg px-6 font-semibold text-ink transition-colors hover:bg-bg/90">
              {t({ en: "Create your office", es: "Cree su oficina" })} <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href="/app" className="inline-flex min-h-12 items-center whitespace-nowrap rounded-full border border-bg/30 px-6 font-semibold text-bg transition-colors hover:bg-bg/10">
              {t({ en: "Try the demo office", es: "Pruebe la oficina de prueba" })}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
