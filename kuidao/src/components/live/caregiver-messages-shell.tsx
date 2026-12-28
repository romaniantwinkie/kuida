"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LangToggle } from "@/components/lang-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { useT } from "@/lib/i18n";

/** Header and phone-width column around the caregiver's messages. */
export function CaregiverMessagesShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="min-h-screen bg-surface-2">
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-bg sm:border-x sm:border-line">
        <header className="flex items-center justify-between px-4 pb-2 pt-4">
          <Link href="/c" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink">
            <ArrowLeft className="size-4" /> {t({ en: "My profile", es: "Mi perfil" })}
          </Link>
          <div className="flex items-center">
            <LangToggle compact />
            <ThemeToggle tooltipSide="left" />
          </div>
        </header>
        <main className="flex-1 px-4 pb-4">
          <h1 className="pb-4 pt-2 text-3xl font-semibold tracking-tight">{t({ en: "Messages", es: "Mensajes" })}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
