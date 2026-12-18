"use client";

import { FoundingOfferBanner } from "@/components/founding-offer";
import { PricingCards } from "@/components/pricing-cards";
import { useT } from "@/lib/i18n";

const QA = [
  {
    q: { en: "What happens after the free months?", es: "¿Qué pasa después de los meses gratis?" },
    a: {
      en: "We remind you by email before they end. Pick the paid plan to keep going, or do nothing: the office pauses and nothing is charged. Caregivers keep their own profiles and documents either way.",
      es: "Le avisamos por correo antes de que terminen. Elija el plan pagado para seguir, o no haga nada: la oficina se pausa y no se cobra nada. Los cuidadores conservan su perfil y sus documentos en ambos casos.",
    },
  },
  {
    q: { en: "Do caregivers pay anything?", es: "¿Los cuidadores pagan algo?" },
    a: { en: "No. Caregivers join, keep their documents and get offers for free, always.", es: "No. Los cuidadores se registran, guardan sus documentos y reciben ofertas gratis, siempre." },
  },
  {
    q: { en: "Is there a charge per text?", es: "¿Se cobra por cada texto?" },
    a: { en: "No. Shift offers by text are included in the price.", es: "No. Las ofertas de turno por texto están incluidas en el precio." },
  },
];

export function PricingPage({ spotsLeft }: { spotsLeft: number | null }) {
  const t = useT();
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="text-center">
        <p className="eyebrow">{t({ en: "Pricing", es: "Precios" })}</p>
        <h1 className="mt-3 font-display text-[40px] leading-tight tracking-tight sm:text-5xl">{t({ en: "One price per location.", es: "Un precio por oficina." })}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          {t({
            en: "Every feature, unlimited shifts and coordinators. Cancel any month.",
            es: "Todas las funciones, turnos y coordinadores ilimitados. Cancele cuando quiera.",
          })}
        </p>
      </div>
      <FoundingOfferBanner className="mt-12" spotsLeft={spotsLeft} />
      <div className="mt-10">
        <PricingCards />
      </div>
      <div className="mx-auto mt-16 max-w-3xl divide-y divide-line">
        {QA.map(({ q, a }) => (
          <details key={q.en} className="group py-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {t(q)}
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(a)}</p>
          </details>
        ))}
      </div>
    </main>
  );
}
