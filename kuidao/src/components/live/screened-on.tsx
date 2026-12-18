"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { setScreened } from "@/server/actions/offers";
import { useLang } from "@/lib/i18n";
import { serverMsg } from "@/lib/server-errors-es";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const long = (iso: string, lang: "en" | "es") => new Date(`${iso}T12:00:00`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric" });

/** The day this office checked the caregiver's Clearinghouse eligibility. Text offers go only to screened caregivers. */
export function ScreenedOn({ caregiverId, firstName, screenedOn, textsOn }: { caregiverId: string; firstName: string; screenedOn: string | null; textsOn: boolean }) {
  const toast = useToast();
  const [value, setValue] = useState(screenedOn ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];

  const save = (next: string | null) =>
    start(async () => {
      setError(null);
      const r = await setScreened({ caregiverId, screenedOn: next });
      if (!r.ok) return setError(serverMsg(r.error, lang));
      if (!next) setValue("");
      toast(next ? t({ en: `Screening date saved for ${firstName}.`, es: `Fecha de verificación guardada para ${firstName}.` }) : t({ en: `Screening date cleared for ${firstName}.`, es: `Fecha de verificación borrada para ${firstName}.` }));
    });

  return (
    <Card className="p-5">
      <p className="eyebrow">{t({ en: "Screening", es: "Verificación" })}</p>
      <p className="mt-2 flex items-start gap-2 text-sm">
        <BadgeCheck className={screenedOn ? "mt-0.5 size-4 shrink-0 text-ok" : "mt-0.5 size-4 shrink-0 text-muted"} />
        {screenedOn
          ? t({ en: `Your office checked ${firstName}'s Clearinghouse eligibility on ${long(screenedOn, lang)}.`, es: `Su oficina revisó la elegibilidad de ${firstName} en el Clearinghouse el ${long(screenedOn, lang)}.` })
          : t({ en: "Not screened by your office yet. Offers go only to screened caregivers.", es: "Su oficina todavía no lo ha verificado. Las ofertas van solo a cuidadores verificados." })}
      </p>
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (value) save(value);
        }}
      >
        <label className="grid gap-1 text-sm">
          <span className="font-medium">{t({ en: "Date you checked", es: "Fecha en que lo revisó" })}</span>
          <input
            type="date"
            max={today()}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "screened-error" : undefined}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm"
          />
        </label>
        <Button type="submit" disabled={pending || !value || value === screenedOn}>
          {t({ en: "Save date", es: "Guardar fecha" })}
        </Button>
        {screenedOn && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => save(null)}>
            {t({ en: "Clear date", es: "Borrar fecha" })}
          </Button>
        )}
      </form>
      {error && (
        <p id="screened-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 text-sm text-muted">
        <MessageSquareText className="mt-0.5 size-4 shrink-0" />
        {textsOn
          ? t({ en: `${firstName} gets shift offers by text.`, es: `${firstName} recibe ofertas de turno por texto.` })
          : t({ en: `${firstName} has texts turned off, so offers can't go by text.`, es: `${firstName} tiene los textos apagados, así que las ofertas no le llegan por texto.` })}
      </p>
    </Card>
  );
}
