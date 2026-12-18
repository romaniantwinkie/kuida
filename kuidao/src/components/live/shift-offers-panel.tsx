"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useLang } from "@/lib/i18n";
import { sendShiftOffers } from "@/server/actions/offers";
import type { OfferableCaregiver, ShiftOfferRow } from "@/server/offer-queries";

type Copy = { en: string; es: string };

const STATUS: Record<ShiftOfferRow["status"], { label: Copy; tone: Tone }> = {
  queued: { label: { en: "Sending", es: "Enviando" }, tone: "muted" },
  sent: { label: { en: "Waiting for an answer", es: "Esperando respuesta" }, tone: "info" },
  accepted: { label: { en: "Took the shift", es: "Tomó el turno" }, tone: "ok" },
  declined: { label: { en: "Passed", es: "No lo tomó" }, tone: "muted" },
  late: { label: { en: "Answered after it was taken", es: "Respondió cuando ya estaba tomado" }, tone: "muted" },
  closed: { label: { en: "Closed", es: "Cerrada" }, tone: "muted" },
  failed: { label: { en: "Didn't go through", es: "No llegó" }, tone: "danger" },
};

const SKIP: Record<string, Copy> = {
  "not-connected": { en: "not connected with your office", es: "no está conectado con su oficina" },
  "not-screened": { en: "not screened yet", es: "aún sin verificación de antecedentes" },
  "no-texts": { en: "can't reach: no texts or app alerts", es: "sin forma de contacto: ni textos ni alertas de la app" },
  "already-offered": { en: "already offered", es: "ya recibió la oferta" },
  "send-failed": { en: "the offer didn't go through", es: "la oferta no llegó" },
};

const CHANNEL: Record<string, Copy> = {
  sms: { en: "text", es: "texto" },
  push: { en: "app alert", es: "alerta de la app" },
  app: { en: "in the app", es: "en la app" },
};

/** Sends an open shift to screened caregivers by text and app alert. The first to take it gets it; the list shows who answered. */
export function ShiftOffersPanel({
  shiftId,
  open,
  approved,
  caregivers,
  offers,
  timeZone,
}: {
  shiftId: string;
  timeZone: string;
  open: boolean;
  approved: boolean;
  caregivers: OfferableCaregiver[];
  offers: ShiftOfferRow[];
}) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const loc = lang === "es" ? "es-US" : "en-US";
  const time = (d: Date | string | null) => (d ? new Date(d).toLocaleString(loc, { timeZone, weekday: "short", hour: "numeric", minute: "2-digit" }) : null);
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const offered = new Set(offers.map((o) => o.caregiverId));
  const reachable = (c: OfferableCaregiver) => c.textsOn || c.appOn;
  const ready = caregivers.filter((c) => c.screenedOn && reachable(c) && !offered.has(c.caregiverId));
  const notReady = caregivers.filter((c) => (!c.screenedOn || !reachable(c)) && !offered.has(c.caregiverId));
  const taker = offers.find((o) => o.status === "accepted");
  const nameOf = (id: string) => caregivers.find((c) => c.caregiverId === id)?.name ?? t({ en: "A caregiver", es: "Un cuidador" });
  const how = (c: OfferableCaregiver) =>
    [c.textsOn && t({ en: "text", es: "texto" }), c.appOn && t({ en: "app alert", es: "alerta de la app" })].filter(Boolean).join(" + ");

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const send = () =>
    start(async () => {
      setError(null);
      const r = await sendShiftOffers({ shiftId, caregiverIds: picked });
      const skipped = (r.skipped ?? []).map((x) => `${nameOf(x.caregiverId)}: ${SKIP[x.reason] ? t(SKIP[x.reason]) : x.reason}`);
      if (!r.ok) return setError([r.error, ...skipped].join(" "));
      setPicked([]);
      const n = r.sent ?? 0;
      toast(t({ en: `Offer sent to ${n} ${n === 1 ? "caregiver" : "caregivers"}.`, es: `Oferta enviada a ${n} ${n === 1 ? "cuidador" : "cuidadores"}.` }));
      if (skipped.length) setError(t({ en: "Not sent to ", es: "No se envió a " }) + skipped.join("; ") + ".");
    });

  return (
    <Card>
      <CardHeader
        title={t({ en: "Shift offers", es: "Ofertas del turno" })}
        subtitle={
          taker
            ? t({ en: `${taker.name} took this shift.`, es: `${taker.name} tomó este turno.` })
            : t({
                en: "Offers go out by text and app alert. The first caregiver to take it gets the shift, and everyone else hears it's taken.",
                es: "Las ofertas salen por texto y alerta de la app. El primer cuidador que la acepta se queda con el turno, y a los demás se les avisa.",
              })
        }
      />
      {offers.length > 0 && (
        <ul className="divide-y divide-line">
          {offers.map((o) => (
            <li key={o.caregiverId} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span>
                <span className="font-medium">{o.name}</span>
                {o.channels.length > 0 && <span className="text-xs text-muted"> · {o.channels.map((c) => (CHANNEL[c] ? t(CHANNEL[c]) : c)).join(", ")}</span>}
              </span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-muted">{time(o.respondedAt) ?? time(o.sentAt)}</span>
                <Badge tone={STATUS[o.status].tone} dot>
                  {t(STATUS[o.status].label)}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line p-5 first:border-t-0">
        {!approved ? (
          <p className="text-sm text-muted">{t({ en: "You can send shift offers once your license is verified.", es: "Podrá enviar ofertas cuando su licencia esté verificada." })}</p>
        ) : !open ? (
          <p className="text-sm text-muted">{t({ en: "This shift isn't open, so no new offers can go out.", es: "Este turno no está abierto, así que no se pueden enviar ofertas nuevas." })}</p>
        ) : caregivers.length === 0 ? (
          <p className="text-sm text-muted">
            {t({
              en: "Offers go to caregivers connected with your office. Connect with someone from the list below first.",
              es: "Las ofertas van a cuidadores conectados con su oficina. Primero conéctese con alguien de la lista de abajo.",
            })}
          </p>
        ) : (
          <>
            {ready.length > 0 ? (
              <fieldset>
                <legend className="text-sm font-medium">{t({ en: "Who should get the offer?", es: "¿Quién debe recibir la oferta?" })}</legend>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {ready.map((c) => (
                    <li key={c.caregiverId}>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-surface-2">
                        <input type="checkbox" className="size-4 accent-[rgb(var(--brand))]" checked={picked.includes(c.caregiverId)} onChange={() => toggle(c.caregiverId)} />
                        <span className="text-sm">
                          {c.name} <span className="text-muted">· {c.role} · {how(c)}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : (
              <p className="text-sm text-muted">{t({ en: "Everyone who can get an offer has had this one.", es: "Todos los que pueden recibir ofertas ya recibieron esta." })}</p>
            )}
            {notReady.length > 0 && (
              <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm">
                <p className="font-medium">{t({ en: "Can't get an offer yet", es: "Aún no pueden recibir ofertas" })}</p>
                <ul className="mt-1 space-y-1 text-muted">
                  {notReady.map((c) => (
                    <li key={c.caregiverId}>
                      <Link href={`/app/caregivers/${c.caregiverId}`} className="text-ink underline-offset-2 hover:underline">
                        {c.name}
                      </Link>
                      {": "}
                      {!c.screenedOn
                        ? t({ en: "add the date you checked the Clearinghouse on their profile", es: "agregue en su perfil la fecha en que revisó el Clearinghouse" })
                        : t({ en: "no texts or app alerts turned on", es: "no tiene textos ni alertas de la app activados" })}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {error}
              </p>
            )}
            {ready.length > 0 && (
              <Button type="button" className="mt-4" onClick={send} disabled={pending || picked.length === 0}>
                <Send aria-hidden="true" className="size-4" />
                {pending
                  ? t({ en: "Sending…", es: "Enviando…" })
                  : picked.length
                    ? t({ en: `Send the offer to ${picked.length}`, es: `Enviar la oferta a ${picked.length}` })
                    : t({ en: "Send the offer", es: "Enviar la oferta" })}
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
