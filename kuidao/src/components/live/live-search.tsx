"use client";

import { FormEvent, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { AddressSearch } from "@/components/address-search";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LANGUAGES, ROLES, langLabel, roleLabel } from "@/lib/catalog";
import { useLang } from "@/lib/i18n";
import { serverMsg } from "@/lib/server-errors-es";
import { DAYS } from "@/lib/data";
import type { LiveMatch } from "@/lib/live-match";
import type { Place } from "@/lib/geocode";
import { searchCaregivers } from "@/server/actions/search";
import { LiveMatchList } from "./live-match-list";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const DAYS_ES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "a" : "p"}`;

/** Find caregivers for any address, role and time, beyond your roster. The address is only used for this search. */
export function LiveSearch({ approved, near }: { approved: boolean; near?: [number, number] }) {
  const today = (new Date().getDay() + 6) % 7;
  const [place, setPlace] = useState<Place | null>(null);
  const [q, setQ] = useState({ role: "HHA" as (typeof ROLES)[number], language: "" as string, languageRequired: false, day: today, start: 8, end: 14 });
  const [res, setRes] = useState<{ eligible: LiveMatch[]; blocked: LiveMatch[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];

  function run(e?: FormEvent, p = place) {
    e?.preventDefault();
    if (!p) return setErr(t({ en: "Type an address or ZIP code and pick it from the list.", es: "Escriba una dirección o código postal y elíjalo de la lista." }));
    setErr(null);
    start(async () => {
      const r = await searchCaregivers({ lat: p.lat, lng: p.lng, role: q.role, language: (q.language || null) as (typeof LANGUAGES)[number] | null, languageRequired: q.languageRequired, day: q.day, start: q.start, end: q.end });
      if (!r.ok) return setErr(serverMsg(r.error, lang));
      setRes({ eligible: r.eligible, blocked: r.blocked });
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <form onSubmit={run} className="grid gap-4 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))_auto] lg:items-end" noValidate>
          <AddressSearch
            label={t({ en: "Address or ZIP of the visit", es: "Dirección o código postal de la visita" })}
            near={near}
            onPlace={(p) => {
              setPlace(p);
              run(undefined, p);
            }}
          />
          <label className="block text-sm font-medium">
            {t({ en: "Role", es: "Rol" })}
            <select className="field" value={q.role} onChange={(e) => setQ({ ...q, role: e.target.value as (typeof ROLES)[number] })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{roleLabel(r, lang)}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t({ en: "Language", es: "Idioma" })}
            <select className="field" value={q.language} onChange={(e) => setQ({ ...q, language: e.target.value })}>
              <option value="">{t({ en: "Any", es: "Cualquiera" })}</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{langLabel(l, lang)}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t({ en: "Day", es: "Día" })}
            <select className="field" value={q.day} onChange={(e) => setQ({ ...q, day: Number(e.target.value) })}>
              {DAYS.map((d, i) => (
                <option key={d} value={i}>
                  {lang === "es" ? DAYS_ES[i] : d}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-medium">
              {t({ en: "From", es: "Desde" })}
              <select className="field" value={q.start} onChange={(e) => setQ({ ...q, start: Number(e.target.value) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              {t({ en: "To", es: "Hasta" })}
              <select className="field" value={q.end} onChange={(e) => setQ({ ...q, end: Number(e.target.value) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Button type="submit" disabled={pending}>
            <Search className="size-4" /> {pending ? t({ en: "Searching…", es: "Buscando…" }) : t({ en: "Find caregivers", es: "Buscar cuidadores" })}
          </Button>
        </form>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-4 accent-[rgb(var(--brand))]" disabled={!q.language} checked={q.languageRequired} onChange={(e) => setQ({ ...q, languageRequired: e.target.checked })} />
          {t({ en: "Language is required, not just preferred", es: "El idioma es obligatorio, no solo preferido" })}
        </label>
        {err && (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {err}
          </p>
        )}
        <p className="mt-2 text-xs text-muted">{t({ en: "The address is used only for this search and is never saved. Results include caregivers who aren't on your roster yet.", es: "La dirección se usa solo para esta búsqueda y nunca se guarda. Los resultados incluyen cuidadores que aún no están en su personal." })}</p>
      </Card>
      {res && place && (
        <LiveMatchList
          eligible={res.eligible}
          blocked={res.blocked}
          center={{ lat: Math.round(place.lat * 100) / 100, lng: Math.round(place.lng * 100) / 100, label: t({ en: "Search area (approx.)", es: "Zona de búsqueda (aprox.)" }) }}
          approved={approved}
          emptyHint={t({ en: "No visible caregiver within 30 miles fits this role and time yet. Try another time or role, or invite your roster.", es: "Todavía no hay un cuidador visible a menos de 30 millas para este rol y horario. Pruebe otro horario o rol, o invite a su personal." })}
        />
      )}
    </div>
  );
}
