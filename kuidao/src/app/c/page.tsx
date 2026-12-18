import { redirect } from "next/navigation";
import { CaregiverAppDemo } from "@/components/demo/caregiver-app-demo";
import { LiveCaregiverHome } from "@/components/live/caregiver-home";
import { getSession } from "@/server/auth";
import {
  caregiverProfile,
  caregiverVault,
  connectionsForCaregiver,
} from "@/server/queries";
import { CaregiverVault } from "@/components/live/caregiver-vault";
import { ConnectionRequests } from "@/components/live/connection-requests";
import { textingState } from "@/server/offer-queries";
import { CONSENT_WORDING } from "@/server/sms-core";
import { appOffers } from "@/server/offers";
import { MyOffers } from "@/components/live/my-offers";
import { LangProvider } from "@/lib/i18n";
import { getLang } from "@/lib/lang-server";

export const metadata = { title: "My shifts" };

export default async function CaregiverAppPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string }>;
}) {
  const { offer } = await searchParams;
  const s = await getSession();
  if (!s) return <CaregiverAppDemo />;
  if (s.user.kind !== "caregiver") redirect("/app");
  const profile = await caregiverProfile(s.user.id);
  if (!profile) redirect("/caregivers/signup");
  const [conns, vault, texting, offers] = await Promise.all([
    connectionsForCaregiver(s.user.id),
    caregiverVault(s.user.id),
    textingState(s.user.id),
    appOffers(s.user.id),
  ]);
  const lang = await getLang();
  return (
    <LangProvider lang={lang}>
      <LiveCaregiverHome
        profile={profile}
        cardUrl={`${process.env.APP_URL ?? ""}/app/caregivers/${s.user.id}`}
        connections={<ConnectionRequests items={conns} />}
        vault={
          <CaregiverVault
            userId={s.user.id}
            docs={vault.docs}
            agencies={vault.agencies}
            views={vault.views}
          />
        }
        docCount={vault.docs.length}
        texting={texting}
        consent={CONSENT_WORDING}
        offers={<MyOffers offers={offers} focusId={offer} />}
      />
    </LangProvider>
  );
}
