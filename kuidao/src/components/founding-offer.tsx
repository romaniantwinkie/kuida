"use client";

import Link from "next/link";
import { Gift } from "lucide-react";
import { FOUNDING_OFFER } from "@/lib/product";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** Agency launch offer: first 50 agencies get 6 months free. */
export function FoundingOfferBanner({ className, spotsLeft }: { className?: string; spotsLeft?: number | null }) {
  const t = useT();
  const { agencies, freeMonths } = FOUNDING_OFFER;
  return (
    <div className={cn("mx-auto flex max-w-4xl flex-col items-start gap-4 rounded-2xl border border-brand/20 bg-brand-soft p-5 sm:flex-row sm:items-center sm:p-6", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-brand-ink">
        <Gift aria-hidden="true" className="size-5" />
      </span>
      <div className="flex-1">
        <p className="font-semibold">
          {t({
            en: `Founding offer: ${freeMonths} months free for the first ${agencies} agencies`,
            es: `Oferta de fundadores: ${freeMonths} meses gratis para las primeras ${agencies} agencias`,
          })}
          {spotsLeft != null && <span className="font-normal text-muted"> · {t({ en: `${spotsLeft} spots left`, es: `quedan ${spotsLeft}` })}</span>}
        </p>
        <p className="mt-1 text-sm text-muted">
          {t({
            en: `No card to start. After ${freeMonths} months, stay at the regular price or cancel.`,
            es: `Sin tarjeta para empezar. Después de ${freeMonths} meses, siga con el precio normal o cancele.`,
          })}{" "}
          <Link href="/legal#founding-offer" className="font-medium text-brand underline-offset-2 hover:underline">
            {t({ en: "See offer terms", es: "Ver condiciones" })}
          </Link>
        </p>
      </div>
    </div>
  );
}
