import Link from "next/link";
import { ArrowLeft, CalendarClock, DollarSign, Languages, MapPin, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { dayLabel, fmt12 } from "@/lib/time";
import { payRange } from "@/lib/money";
import { langLabel, roleLabel, skillLabel } from "@/lib/catalog";
import { serverT } from "@/lib/lang-server";
import type { Session } from "@/server/auth";
import { rankForLiveShift } from "@/server/matching";
import { offerableCaregivers, shiftOffers } from "@/server/offer-queries";
import type { getShift } from "@/server/queries";
import { LiveMatchList } from "./live-match-list";
import { ShiftOffersPanel } from "./shift-offers-panel";

type S = NonNullable<Awaited<ReturnType<typeof getShift>>>;

export async function LiveShiftDetail({ s, shift }: { s: Session & { agency: NonNullable<Session["agency"]> }; shift: S }) {
  const [r, caregivers, offers] = await Promise.all([
    rankForLiveShift(s.agency.id, shift),
    offerableCaregivers(s.agency.id),
    shiftOffers(s.agency.id, shift.id),
  ]);
  const t = await serverT();
  const lang = t.lang;
  const facts = [
    { icon: CalendarClock, label: `${dayLabel(shift.date, lang)} · ${fmt12(shift.start)}–${fmt12(shift.end)}` },
    { icon: MapPin, label: `${shift.area} · ${shift.zip}` },
    { icon: Stethoscope, label: [roleLabel(shift.role, lang), ...shift.skills.map((k) => skillLabel(k, lang))].join(" · ") },
    { icon: Languages, label: shift.language
        ? `${langLabel(shift.language, lang)}${shift.languageRequired ? t({ en: " (required)", es: " (obligatorio)" }) : t({ en: " (preferred)", es: " (preferido)" })}`
        : t({ en: "Any language", es: "Cualquier idioma" }) },
    { icon: DollarSign, label: `${payRange(shift.payMin, shift.payMax)}${t({ en: "/h", es: "/hora" })}` },
  ];
  return (
    <>
      <Link href="/app/shifts" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {t({ en: "Shifts", es: "Turnos" })}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl tracking-tight sm:text-[34px]">{shift.area}</h1>
        <Badge tone={shift.status === "filled" ? "ok" : shift.status === "cancelled" ? "muted" : "accent"} dot>
          {t(
            shift.status === "filled"
              ? { en: "Filled", es: "Cubierto" }
              : shift.status === "cancelled"
                ? { en: "Cancelled", es: "Cancelado" }
                : shift.status === "outreach"
                  ? { en: "Offers out", es: "Ofertas enviadas" }
                  : { en: "Open", es: "Abierto" },
          )}
        </Badge>
        <span className="font-mono text-sm text-muted">#{shift.number}</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {facts.map((f) => (
          <li key={f.label} className="flex items-center gap-2">
            <f.icon className="size-4 text-muted" /> {f.label}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <ShiftOffersPanel
          shiftId={shift.id}
          open={(shift.status === "open" || shift.status === "outreach") && !shift.past}
          approved={s.agency.status === "approved"}
          caregivers={caregivers}
          offers={offers}
          timeZone={s.agency.timezone}
        />
      </div>
      <div className="mt-6">
        {r.noLocation ? (
          <p className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
            {t({
              en: `We couldn't place ZIP ${shift.zip} on the map, so we can't rank caregivers nearby. Edit the shift and check the ZIP code.`,
              es: `No pudimos ubicar el código postal ${shift.zip} en el mapa, así que no podemos ordenar a los cuidadores cercanos. Edite el turno y revise el código postal.`,
            })}
          </p>
        ) : (
          <LiveMatchList
            eligible={r.eligible}
            blocked={r.blocked}
            center={shift.lat != null && shift.lng != null ? { lat: shift.lat, lng: shift.lng, label: `${shift.area} ${t({ en: "(approx.)", es: "(aprox.)" })}` } : null}
            shiftId={shift.id}
            approved={s.agency.status === "approved"}
            emptyHint={t({
              en: "No visible caregiver within 30 miles fits this shift yet. Invite your roster from Roster, or widen the role or language.",
              es: "Todavía no hay un cuidador visible a menos de 30 millas que encaje con este turno. Invite a su personal desde Personal, o amplíe el rol o el idioma.",
            })}
          />
        )}
      </div>
    </>
  );
}
