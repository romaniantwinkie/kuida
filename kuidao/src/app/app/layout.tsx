import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppSidebar, AppTopbar, type Account } from "@/components/app-nav";
import { AgencyStatusBanner } from "@/components/agency-status-banner";
import { CommandPalette } from "@/components/command-palette";
import { SampleDataBanner } from "@/components/sample-data-banner";
import { getSession } from "@/server/auth";
import { shiftStats } from "@/server/queries";
import { getLang } from "@/lib/lang-server";
import { LangProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Cercana console" },
};

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await getSession();
  if (s?.user.kind === "caregiver") redirect("/c");
  // Cercana staff have their own page; the console would only show them the sample office.
  if (s?.user.kind === "admin" && !s.agency) redirect("/admin");
  const lang = await getLang();
  let account: Account | undefined;
  if (s?.agency) {
    const st = await shiftStats(s.agency.id);
    account = {
      email: s.user.email,
      name: s.user.name,
      agency: s.agency.name,
      role: s.agency.role,
      status: s.agency.status,
      openShifts: st.open,
    };
  }
  return (
    <LangProvider lang={lang}>
      <div className="flex min-h-screen">
        <AppSidebar account={account} />
        <CommandPalette live={Boolean(account)} />
        <div className="min-w-0 flex-1">
          <AppTopbar account={account} />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {s?.agency && (
              <AgencyStatusBanner
                status={s.agency.status}
                reason={s.agency.statusReason}
                lang={lang}
              />
            )}
            {account && <SampleDataBanner />}
            {children}
          </main>
        </div>
      </div>
    </LangProvider>
  );
}
