"use client";

import { useState, useTransition } from "react";
import { MessageSquareText } from "lucide-react";
import { SmsConsentText } from "@/components/sms-consent-text";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useLang, useT } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { setTextOffers } from "@/server/actions/caregiver";

type State = { status: "none" | "opted_in" | "opted_out"; hasMobile: boolean; lang: "en" | "es" };

/** Shift offers by text, on or off. Turning them on shows the exact consent wording the server records. */
export function TextOffersSwitch({ state, consent, onEditProfile }: { state: State | null; consent: { en: string; es: string }; onEditProfile?: () => void }) {
  const t = useT();
  const [lang] = useLang();
  const es = lang === "es";
  const toast = useToast();
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const on = state?.status === "opted_in";

  const change = (next: boolean) =>
    start(async () => {
      setError(null);
      const r = await setTextOffers({ on: next, es });
      if (!r.ok) return setError(r.error);
      setAgreed(false);
      toast(next ? t({ en: "Texts on. We sent you a confirmation text.", es: "Textos activados. Te enviamos un texto de confirmación." }) : t({ en: "Texts off", es: "Textos desactivados" }));
    });

  return (
    <section className={cn("rounded-3xl border p-5", on ? "border-brand/30 bg-brand-soft/60" : "border-line bg-surface")}>
      <div className="flex items-start gap-3">
        <MessageSquareText className={cn("mt-0.5 size-5 shrink-0", on ? "text-brand" : "text-muted")} />
        <div>
          <h2 className="font-semibold">{on ? t({ en: "Shift offers come by text", es: "Recibes ofertas de turnos por texto" }) : t({ en: "Shift offers by text are off", es: "Las ofertas por texto están desactivadas" })}</h2>
          <p className="mt-1 text-sm text-muted">
            {on
              ? t({ en: "Reply 1 to take a shift or 2 to pass. Reply STOP any time to stop texts.", es: "Responde 1 para tomar un turno o 2 si no. Responde STOP cuando quieras para dejar de recibir textos." })
              : t({ en: "Agencies you're connected with can text you open shifts. Your number stays private.", es: "Las agencias con las que estás conectado pueden enviarte turnos por texto. Tu número sigue siendo privado." })}
          </p>
        </div>
      </div>

      {on ? (
        <Button type="button" variant="secondary" className="mt-4 w-full" disabled={pending} onClick={() => change(false)}>
          {t({ en: "Turn off texts", es: "Desactivar textos" })}
        </Button>
      ) : !state?.hasMobile ? (
        <div className="mt-4">
          <p className="text-sm">{t({ en: "Add your mobile number to your profile first.", es: "Primero agrega tu celular a tu perfil." })}</p>
          {onEditProfile && (
            <Button type="button" variant="secondary" className="mt-3 w-full" onClick={onEditProfile}>
              {t({ en: "Add my mobile number", es: "Agregar mi celular" })}
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm leading-relaxed text-muted">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[rgb(var(--brand))]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              <SmsConsentText text={es ? consent.es : consent.en} />
            </span>
          </label>
          <Button type="button" className="mt-3 w-full" disabled={pending || !agreed} onClick={() => change(true)}>
            {t({ en: "Turn on texts", es: "Activar textos" })}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
