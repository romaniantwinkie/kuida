"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLang } from "@/lib/i18n";
import { FOUNDING_OFFER, PLANS } from "@/lib/product";
import { manageBilling, setCancel, subscribe } from "@/server/actions/billing";
import type { BillingState } from "@/server/billing";

type Copy = { en: string; es: string };
const STATUS: Record<BillingState["status"], [Copy, Tone]> = {
  none: [{ en: "No plan yet", es: "Sin plan todavía" }, "muted"],
  trialing: [{ en: "Free months", es: "Meses gratis" }, "ok"],
  active: [{ en: "Active", es: "Activo" }, "ok"],
  past_due: [{ en: "Payment didn't go through", es: "El pago no se completó" }, "warn"],
  canceled: [{ en: "Canceled", es: "Cancelado" }, "muted"],
};

/** The office plan, its free months and the founding offer. Card details never touch Cercana: Stripe holds them. */
export function BillingCard({ billing, isOwner, timeZone }: { billing: BillingState; isOwner: boolean; timeZone: string }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const loc = lang === "es" ? "es-US" : "en-US";
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const office = PLANS[0];
  const day = (d: Date | null) => (d ? new Date(d).toLocaleDateString(loc, { timeZone, month: "long", day: "numeric", year: "numeric" }) : "");
  const [label, tone] = STATUS[billing.status];
  const hasPlan = billing.status === "trialing" || billing.status === "active" || billing.status === "past_due";

  const go = (fn: () => Promise<{ ok: boolean; error?: string; url?: string | null }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) return setError(r.error ?? t({ en: "That didn't work. Try again.", es: "No funcionó. Inténtelo de nuevo." }));
      if (r.url) window.location.assign(r.url);
      else router.refresh();
    });

  return (
    <Card className="mb-8 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <CreditCard aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted" />
          <div>
            <h2 className="font-semibold">
              {t({ en: "Plan", es: "Plan" })}: {t(office.name)}
              {office.monthly != null && <span className="font-normal text-muted"> · ${office.monthly}{t({ en: "/location/month", es: "/ubicación/mes" })}</span>}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {billing.status === "trialing" && billing.trialEndsAt
                ? billing.foundingNumber
                  ? t({ en: `Founding agency #${billing.foundingNumber}. Free until ${day(billing.trialEndsAt)}.`, es: `Agencia fundadora #${billing.foundingNumber}. Gratis hasta el ${day(billing.trialEndsAt)}.` })
                  : t({ en: `Free until ${day(billing.trialEndsAt)}.`, es: `Gratis hasta el ${day(billing.trialEndsAt)}.` })
                : billing.status === "active" && billing.currentPeriodEnd
                  ? t({ en: `Renews ${day(billing.currentPeriodEnd)}.`, es: `Se renueva el ${day(billing.currentPeriodEnd)}.` })
                  : billing.status === "past_due"
                    ? t({ en: "Update the card on file to keep your office active.", es: "Actualice la tarjeta registrada para mantener su oficina activa." })
                    : billing.foundingEligible
                      ? t({
                          en: `The first ${FOUNDING_OFFER.agencies} agencies get ${FOUNDING_OFFER.freeMonths} months free. ${billing.foundingLeft} spots left.`,
                          es: `Las primeras ${FOUNDING_OFFER.agencies} agencias tienen ${FOUNDING_OFFER.freeMonths} meses gratis. Quedan ${billing.foundingLeft} cupos.`,
                        })
                      : t({ en: "Caregivers never pay. No fee per shift or per hire.", es: "Los cuidadores nunca pagan. Sin cargo por turno ni por contratación." })}
              {billing.cancelAtPeriodEnd && hasPlan && " " + t({ en: "It ends then and won't renew.", es: "Termina en esa fecha y no se renueva." })}
            </p>
          </div>
        </div>
        <Badge tone={tone} dot>
          {t(label)}
        </Badge>
      </div>

      {isOwner ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {!hasPlan && (
            <Button onClick={() => go(() => subscribe({ plan: "search" }))} disabled={pending}>
              {billing.foundingEligible
                ? t({ en: `Start ${FOUNDING_OFFER.freeMonths} free months`, es: `Empezar ${FOUNDING_OFFER.freeMonths} meses gratis` })
                : t({ en: "Start the Office plan", es: "Empezar el plan Oficina" })}
            </Button>
          )}
          {hasPlan && billing.live && (
            <Button variant="secondary" onClick={() => go(() => manageBilling())} disabled={pending}>
              {t({ en: "Manage card and invoices", es: "Administrar tarjeta y facturas" })}
            </Button>
          )}
          {hasPlan && !billing.live && (
            <Button variant="secondary" onClick={() => go(() => setCancel({ cancel: !billing.cancelAtPeriodEnd }))} disabled={pending}>
              {billing.cancelAtPeriodEnd ? t({ en: "Keep the plan", es: "Mantener el plan" }) : t({ en: "Cancel at the end of the period", es: "Cancelar al final del período" })}
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">{t({ en: "Only the office owner can change the plan.", es: "Solo el dueño de la oficina puede cambiar el plan." })}</p>
      )}
      {!billing.live && (
        <p className="mt-3 text-xs text-muted">
          {t({ en: "Demo mode: no card is asked for and nothing is charged.", es: "Modo de demostración: no se pide tarjeta y no se cobra nada." })}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
