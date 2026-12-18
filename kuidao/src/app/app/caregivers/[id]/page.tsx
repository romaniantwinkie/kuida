import { notFound, redirect } from "next/navigation";
import { Clock, Languages, Lock, MapPin, ShieldCheck } from "lucide-react";
import { PageHead } from "@/components/page-head";
import { Card } from "@/components/ui/card";
import { SLOTS, langLabel, roleLabel } from "@/lib/catalog";
import { serverT } from "@/lib/lang-server";

const DAYS_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
import { DAYS } from "@/lib/data";
import { getSession } from "@/server/auth";
import { audit } from "@/server/db";
import { caregiverForAgency, documentsForAgency } from "@/server/queries";
import { AgencyCaregiverDocs } from "@/components/live/agency-caregiver-docs";
import { ScreenedOn } from "@/components/live/screened-on";
import { offerableCaregivers } from "@/server/offer-queries";

export const metadata = { title: "Caregiver profile" };

/** Opened from a caregiver's QR code or (soon) from search. Approved agencies only. */
export default async function CaregiverProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s?.agency) redirect("/sign-in");
  const { id } = await params;
  const t = await serverT();
  const lang = t.lang;
  if (s.agency.status !== "approved") {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <ShieldCheck className="mx-auto size-8 text-info" />
        <p className="mt-4 text-lg font-semibold">{t({ en: "Caregiver profiles open once your license is verified", es: "Los perfiles de cuidadores se abren cuando se verifique su licencia" })}</p>
        <p className="mt-2 text-sm text-muted">{t({ en: "We check every agency's state license before it can see caregivers. This usually takes one business day.", es: "Revisamos la licencia estatal de cada agencia antes de que pueda ver cuidadores. Suele tomar un día hábil." })}</p>
      </Card>
    );
  }
  const p = await caregiverForAgency(id);
  if (!p) notFound();
  await audit("caregiver.profile_viewed", { caregiver: id }, { agencyId: s.agency.id, userId: s.user.id });
  const [docs, connected] = await Promise.all([documentsForAgency(s.agency.id, id), offerableCaregivers(s.agency.id)]);
  const link = connected.find((c) => c.caregiverId === id);
  const name = `${p.firstName} ${p.lastInitial}.`;
  return (
    <>
      <PageHead eyebrow={t({ en: "Caregiver", es: "Cuidador" })} title={name} sub={`${roleLabel(p.role, lang)} · ${p.city ?? t({ en: "Area not set", es: "Zona sin indicar" })}`} />
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <Card className="overflow-hidden self-start">
          {p.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photo} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="grid aspect-square place-items-center bg-brand-soft text-5xl font-semibold text-brand">{p.firstName[0]}{p.lastInitial}</div>
          )}
          <div className="p-5 text-sm">
            <p className="flex items-center gap-2"><Languages className="size-4 text-muted" /> {p.languages.map((l) => langLabel(l, lang)).join(", ")}</p>
            <p className="mt-2 flex items-center gap-2"><MapPin className="size-4 text-muted" /> {p.city} · {t({ en: `travels up to ${p.radiusMiles} mi`, es: `viaja hasta ${p.radiusMiles} mi` })}</p>
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <p className="eyebrow">{t({ en: "Availability", es: "Disponibilidad" })}</p>
            <div className="mt-3 flex gap-1">
              {DAYS.map((d, i) => (
                <span key={d} className={`grid h-9 flex-1 place-items-center rounded-lg text-xs font-semibold ${p.days.includes(i) ? "bg-brand-soft text-brand" : "bg-surface-2 text-muted"}`}>{lang === "es" ? DAYS_ES[i] : d}</span>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm"><Clock className="size-4 text-muted" /> {p.slots.map((x) => SLOTS.find((s2) => s2.id === x)?.[lang]).filter(Boolean).join(", ") || t({ en: "Times not set", es: "Horario sin indicar" })}</p>
          </Card>
          {p.bio && (
            <Card className="p-5">
              <p className="eyebrow">{t({ en: "About", es: "Sobre mí" })}</p>
              <p className="mt-2 text-sm leading-relaxed">{p.bio}</p>
            </Card>
          )}
          {link && <ScreenedOn caregiverId={id} firstName={p.firstName} screenedOn={link.screenedOn} textsOn={link.textsOn} />}
          <AgencyCaregiverDocs caregiverId={id} firstName={p.firstName} checklist={docs.checklist} shared={docs.shared} inVault={docs.inVault} requested={docs.requested} connection={docs.connection} />
          <p className="flex items-start gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <span>
              <b className="text-ink">{t({ en: "Contact goes through Cercana.", es: "El contacto pasa por Cercana." })}</b>{" "}
              {t({
                en: "Phone, email and documents stay private until the caregiver shares them with your office. You hire and schedule in your own system.",
                es: "El teléfono, el correo y los documentos son privados hasta que el cuidador los comparte con su oficina. Usted contrata y agenda en su propio sistema.",
              })}
            </span>
          </p>
        </div>
      </div>
    </>
  );
}
