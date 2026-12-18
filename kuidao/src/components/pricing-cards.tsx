"use client";

import { Check, Hammer } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { COMING_NEXT, FOUNDING_OFFER, PLANS } from "@/lib/product";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function PricingCards({ showComing = true }: { showComing?: boolean }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-4xl">
      <div className="grid gap-5 md:grid-cols-2">
        {PLANS.map((p) => (
          <article
            key={p.id}
            className={cn(
              "relative flex flex-col rounded-3xl border p-7",
              p.highlight ? "border-brand bg-surface shadow-lift ring-1 ring-brand" : "border-line bg-surface shadow-card",
            )}
          >
            <h3 className="font-display text-2xl">{t(p.name)}</h3>
            <p className="mt-2 text-sm text-muted">{t(p.blurb)}</p>
            <p className="mt-6 flex items-baseline gap-1">
              <span className="font-display text-5xl">$0</span>
              <span className="text-sm text-muted">{t({ en: `for ${FOUNDING_OFFER.freeMonths} months`, es: `por ${FOUNDING_OFFER.freeMonths} meses` })}</span>
            </p>
            <p className="mt-1 text-sm text-ink">
              {p.monthly ? (
                <>
                  {t({ en: "then ", es: "después, " })}
                  <b>{t({ en: `$${p.monthly} per location a month`, es: `$${p.monthly} por oficina al mes` })}</b>
                </>
              ) : (
                t({ en: "then priced with your group", es: "después, precio a la medida de su grupo" })
              )}
            </p>
            <p className="mt-1 text-xs text-muted">{t(p.seats)}</p>
            <ul className="mt-6 flex-1 space-y-3 text-sm">
              {p.features.map((f) => (
                <li key={f.en} className="flex gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span>{t(f)}</span>
                </li>
              ))}
            </ul>
            <ButtonLink href={p.monthly ? "/signup/agency" : "/#demo"} variant={p.highlight ? "primary" : "secondary"} className="mt-8">
              {p.monthly ? t({ en: "Create your office", es: "Cree su oficina" }) : t({ en: "Book a call", es: "Reserve una llamada" })}
            </ButtonLink>
          </article>
        ))}
      </div>
      {showComing && (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Hammer aria-hidden="true" className="size-4 text-muted" />
            {t({ en: "Being built now, included when it ships", es: "En desarrollo, incluido cuando esté listo" })}
          </p>
          <ul className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-3">
            {COMING_NEXT.map((c) => (
              <li key={c.en}>{t(c)}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        {t({
          en: "No per-shift fees, no placement fees, no charge per caregiver. Caregivers never pay.",
          es: "Sin cargos por turno, por colocación ni por cuidador. Los cuidadores nunca pagan.",
        })}
      </p>
    </div>
  );
}
