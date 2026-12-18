import { PageHead } from "@/components/page-head";
import { BillingCard } from "@/components/live/billing-card";
import { DocumentRequirements } from "@/components/live/document-requirements";
import { DEFAULT_REQUIREMENTS } from "@/lib/documents";
import { serverT } from "@/lib/lang-server";
import { getSession } from "@/server/auth";
import { billingState } from "@/server/billing";
import { agencyRequirements } from "@/server/queries";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const s = await getSession();
  const t = await serverT();
  const live = Boolean(s?.agency);
  const req = s?.agency ? await agencyRequirements(s.agency.id) : { list: DEFAULT_REQUIREMENTS, customized: false };
  const billing = s?.agency ? await billingState(s.agency.id) : null;
  return (
    <>
      <PageHead eyebrow={t({ en: "Your office", es: "Su oficina" })} title={t({ en: "Settings", es: "Configuración" })} />
      {billing && s?.agency && <BillingCard billing={billing} isOwner={s.agency.role === "owner"} timeZone={s.agency.timezone} />}
      <h2 className="text-xl font-semibold tracking-tight">{t({ en: "Required documents", es: "Documentos requeridos" })}</h2>
      <p className="mb-4 mt-1 max-w-3xl text-sm text-muted">
        {t({
          en: "The documents your office asks caregivers for. Caregivers see this checklist when they share their vault with you, so nobody sends papers one by one. Cercana never holds Social Security numbers, bank details, immigration papers or W-9s: collect those in your payroll or HR system.",
          es: "Los documentos que su oficina pide a los cuidadores. Los cuidadores ven esta lista cuando comparten su archivo con usted, así nadie envía papeles uno por uno. Cercana nunca guarda números de Seguro Social, datos bancarios, papeles de inmigración ni formularios W-9: pídalos en su sistema de nómina o de recursos humanos.",
        })}
      </p>
      <DocumentRequirements initial={req.list} customized={req.customized} canEdit={!s?.agency || s.agency.role === "owner"} live={live} />
    </>
  );
}
