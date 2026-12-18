"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, MapPin, MessageSquareText } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import { respondToOffer } from "@/server/actions/offers";
import type { AppOffer } from "@/server/offers";

type Copy = { en: string; es: string };
const STATUS: Record<AppOffer["status"], [Copy, Tone]> = {
  sent: [{ en: "No longer open", es: "Ya no está abierta" }, "muted"],
  accepted: [{ en: "It's yours", es: "Es tuyo" }, "ok"],
  declined: [{ en: "You passed", es: "No la tomaste" }, "muted"],
  late: [{ en: "Someone took it first", es: "Otra persona la tomó primero" }, "muted"],
  closed: [{ en: "Closed", es: "Cerrada" }, "muted"],
};

const RESULT: Record<"won" | "filled" | "gone" | "passed", Copy> = {
  won: { en: "The shift is yours. The agency will send you the visit details directly.", es: "El turno es tuyo. La agencia te enviará los detalles de la visita directamente." },
  filled: { en: "Someone took this shift first. Keep an eye out for the next one.", es: "Otra persona tomó este turno primero. Pendiente al próximo." },
  gone: { en: "The agency closed this shift.", es: "La agencia cerró este turno." },
  passed: { en: "You passed on this shift.", es: "No tomaste este turno." },
};

const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

function OfferRow({ o, focus }: { o: AppOffer; focus: boolean }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const loc = lang === "es" ? "es-US" : "en-US";
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<keyof typeof RESULT | null>(null);
  const [error, setError] = useState(false);
  const [label, tone]: [Copy, Tone] = o.open ? [{ en: "Open", es: "Abierta" }, "info"] : STATUS[o.status];
  const day = new Date(o.startsAt).toLocaleDateString(loc, { timeZone: o.timeZone, weekday: "short", month: "short", day: "numeric" });
  const tm = (d: Date) => new Date(d).toLocaleTimeString(loc, { timeZone: o.timeZone, hour: "numeric", minute: "2-digit" });
  const pay = o.payMax > o.payMin ? `${money(o.payMin)}–${money(o.payMax)}` : money(o.payMin);

  const answer = (accept: boolean) =>
    start(async () => {
      setError(false);
      const r = await respondToOffer({ offerId: o.id, accept });
      if (!r.ok) setError(true);
      else setResult(r.result);
      router.refresh();
    });

  return (
    <li id={`offer-${o.id}`} className={`scroll-mt-24 py-4 ${focus ? "-mx-3 rounded-2xl bg-brand/5 px-3" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">{o.agency}</p>
        <Badge tone={tone} dot={tone !== "muted"}>
          {t(label)}
        </Badge>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <CalendarClock aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="tabular-nums">
          {day} · {tm(o.startsAt)}–{tm(o.endsAt)}
        </span>
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
        {o.area} {o.zip} · {o.role} · {pay}/h
      </p>
      {o.won && !result && <p className="mt-2 text-sm">{t(RESULT.won)}</p>}
      {o.open && !result && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button onClick={() => answer(true)} disabled={pending}>
            {t({ en: "Take the shift", es: "Tomar el turno" })}
          </Button>
          <Button variant="secondary" onClick={() => answer(false)} disabled={pending}>
            {t({ en: "Pass", es: "Paso" })}
          </Button>
        </div>
      )}
      <div aria-live="polite">
        {result && <p className={`mt-2 text-sm ${result === "won" ? "font-medium text-ok" : ""}`}>{t(RESULT[result])}</p>}
        {error && (
          <p className="mt-2 text-sm text-danger">
            {t({ en: "This offer was already answered or has closed.", es: "Esta oferta ya tuvo respuesta o se cerró." })}
          </p>
        )}
      </div>
    </li>
  );
}

/** The caregiver's offers. Open ones can be taken or passed here, the same as replying 1 or 2 by text. */
export function MyOffers({ offers, focusId }: { offers: AppOffer[]; focusId?: string }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const openCount = offers.filter((o) => o.open).length;
  useEffect(() => {
    if (focusId) document.getElementById(`offer-${focusId}`)?.scrollIntoView({ block: "center" });
  }, [focusId]);
  return (
    <section className="rounded-3xl border border-line bg-surface p-5" aria-labelledby="my-offers">
      <div className="flex items-center justify-between gap-3">
        <h2 id="my-offers" className="text-lg font-semibold">
          {t({ en: "Shift offers", es: "Ofertas de turno" })}
        </h2>
        {openCount > 0 && (
          <Badge tone="info" dot>
            {openCount} {t(openCount === 1 ? { en: "open", es: "abierta" } : { en: "open", es: "abiertas" })}
          </Badge>
        )}
      </div>
      {offers.length === 0 ? (
        <p className="mt-3 flex items-start gap-3 text-sm text-muted">
          <MessageSquareText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t({
            en: "No offers in the last two weeks. When an agency you're connected with sends one, it shows up here. The first person to take it gets the shift.",
            es: "No hay ofertas en las últimas dos semanas. Cuando una agencia con la que estás conectado te envíe una, aparece aquí. La primera persona que la tome se queda con el turno.",
          })}
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {offers.map((o) => (
            <OfferRow key={o.id} o={o} focus={o.id === focusId} />
          ))}
        </ul>
      )}
    </section>
  );
}
