import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/logo";
import { PageHead } from "@/components/page-head";
import { ThemeToggle } from "@/components/theme-toggle";
import { IconButton } from "@/components/ui/icon-button";
import { LicenseCheckList } from "@/components/admin/license-check-list";
import { agenciesToCheck } from "@/server/actions/admin";
import { signOut } from "@/server/actions/auth";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: "License checks · Cercana admin", robots: { index: false } };

/** Cercana staff only: record what each state's licensing site shows for an office. */
export default async function AdminPage() {
  const s = await requireAdmin();
  const agencies = await agenciesToCheck();
  return (
    <div className="min-h-screen bg-bg">
      <header className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-6">
        <Logo href="/admin" />
        <div className="flex items-center gap-1">
          <span className="hidden text-sm text-muted sm:inline">{s.user.email}</span>
          <ThemeToggle />
          <form action={signOut}>
            <IconButton label="Log out" type="submit">
              <LogOut className="size-5" />
            </IconButton>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <PageHead
          eyebrow="Admin"
          title="License checks"
          sub="Offices waiting for a check come first, then licenses that expire within 60 days. Look each one up on the state's licensing site and record what it shows."
        />
        <LicenseCheckList agencies={agencies} />
      </main>
    </div>
  );
}
