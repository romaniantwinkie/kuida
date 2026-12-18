"use client";

import { CalendarClock, MapPin, MessageSquareText } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { useLang } from "@/lib/i18n";
import type { MyOffer } from "@/server/record-queries";

type Copy = { en: string; es: string };
const STATUS: Record<MyOffer["status"], [Copy, Tone]> = {
  queued: [{ en: "Sending", es: "Enviando" }, "muted"],
  sent: [{ en: "Open: reply 1 to take it", es: "Abierta: responde 1 para tomarla" }, "info"],
  accepted: [{ en: "It's yours", es: "Es tuyo" }, "ok"],
  declined: [{ en: "You passed", es: "No la tomaste" }, "muted"],
  late: [{ en: "Someone took it first", es: "Otra persona la tomó primero" }, "muted"],
  closed: [{ en: "Closed", es: "Cerrada" }, "muted"],
  failed: [{ en: "Text didn't go through", es: "El texto no llegó" }, "warn"],
};

/** The offers this caregiver got by text, so the app shows the same thing as their messages. */
export function MyOffers({ offers }: { offers: MyOffer[] }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const loc = lang === "es" ? "es-US" : "en-US";
  return (
    <section className="rounded-3xl border border-line bg-surface p-5" aria-labelledby="my-offers">
      <p id="my-offers" className="eyebrow">
        {t({ en: "Shift offers", es: "Ofertas de turno" })}
      </p>
      {offers.length === 0 ? (
        <p className="mt-3 flex items-start gap-3 text-sm text-muted">
          <MessageSquareText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t({
            en: "No offers in the last two weeks. When an agency you're connected with sends one, it shows up here and by text.",
            es: "No hay ofertas en las últimas dos semanas. Cuando una agencia con la que estás conectado te envíe una, aparece aquí y por texto.",
          })}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {offers.map((o) => {
            const [label, tone] = STATUS[o.status];
            const day = new Date(o.startsAt).toLocaleDateString(loc, { timeZone: o.timeZone, weekday: "short", month: "short", day: "numeric" });
            const tm = (d: Date) => new Date(d).toLocaleTimeString(loc, { timeZone: o.timeZone, hour: "numeric", minute: "2-digit" });
            const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
            const pay = Number(o.payMax) > Number(o.payMin) ? `${money(Number(o.payMin))}–${money(Number(o.payMax))}` : money(Number(o.payMin));
            return (
              <li key={o.id} className="py-3">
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
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
