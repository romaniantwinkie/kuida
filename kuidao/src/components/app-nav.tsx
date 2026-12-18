"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, FileCheck2, FileClock, Home, LogOut, Search, UserPlus, Users } from "lucide-react";
import { signOut } from "@/server/actions/auth";
import { Logo } from "@/components/logo";
import { OfficeSwitcher } from "@/components/office-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/cn";
import { SHIFTS } from "@/lib/data";
import { IconButton } from "@/components/ui/icon-button";
import { useModKey } from "@/components/command-palette";
import { LangToggle } from "@/components/lang-toggle";
import { useLang } from "@/lib/i18n";

type Copy = { en: string; es: string };

const open = SHIFTS.filter((s) => s.status !== "filled").length;

/** The signed-in agency user. Absent in the public demo. */
export type Account = { email: string; name: string | null; agency: string; role: "owner" | "scheduler"; status: string; openShifts: number };

export const APP_NAV = [
  { href: "/app", label: { en: "Today", es: "Hoy" }, icon: Home },
  { href: "/app/shifts", label: { en: "Shifts", es: "Turnos" }, icon: CalendarRange, count: open },
  { href: "/app/search", label: { en: "Find caregivers", es: "Buscar cuidadores" }, icon: Search },
  { href: "/app/roster", label: { en: "Roster", es: "Personal" }, icon: Users },
  { href: "/app/compliance", label: { en: "Record", es: "Registro" }, icon: FileClock },
  { href: "/app/settings", label: { en: "Settings", es: "Configuración" }, icon: FileCheck2 },
] as { href: string; label: Copy; icon: typeof Home; count?: number }[];

const openSearch = () => window.dispatchEvent(new Event("cercana:command"));

function navFor(account?: Account) {
  if (!account) return APP_NAV;
  const nav = APP_NAV.map((n) => (n.href === "/app/shifts" ? { ...n, count: account.openShifts } : n));
  return [...nav, { href: "/app/team", label: { en: "Team", es: "Equipo" }, icon: UserPlus, count: 0 }];
}

const initials = (a: Account) =>
  (a.name ?? a.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]!.toUpperCase())
    .join("");

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}

export function AppSidebar({ account }: { account?: Account }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const pathname = usePathname();
  const mod = useModKey();
  const nav = navFor(account);
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
      <div className="px-5 pb-4 pt-5">
        <Logo href="/app" />
      </div>
      {account ? (
        <div className="mx-3 rounded-xl border border-line px-3 py-2">
          <p className="truncate text-sm font-semibold">{account.agency}</p>
          <p className="text-xs text-muted">
            {account.status === "approved"
              ? t({ en: "Verified agency", es: "Agencia verificada" })
              : account.status === "suspended"
                ? t({ en: "Suspended", es: "Suspendida" })
                : t({ en: "License check in progress", es: "Revisando la licencia" })}
          </p>
        </div>
      ) : (
        <OfficeSwitcher className="mx-3" />
      )}
      <button
        type="button"
        onClick={openSearch}
        className="mx-3 mt-3 flex min-h-11 items-center gap-3 rounded-xl border border-line px-3 text-sm text-muted hover:bg-surface-2 hover:text-ink"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">{t({ en: "Search", es: "Buscar" })}</span>
        <kbd className="rounded-md border border-line px-1.5 text-xs">{mod}</kbd>
      </button>
      <nav aria-label={t({ en: "Console", es: "Consola" })} className="mt-3 flex-1 space-y-1 px-3">
        {nav.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "flex min-h-11 items-center gap-3 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors",
                active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              <n.icon className="size-[18px]" strokeWidth={1.9} />
              <span className="flex-1">{t(n.label)}</span>
              {n.count ? <span className="min-w-6 rounded-full bg-brand px-2 text-center text-xs font-semibold text-brand-ink" aria-label={t({ en: `${n.count} open`, es: `${n.count} abiertos` })}>{n.count}</span> : null}
            </Link>
          );
        })}
      </nav>
      {!account && (
        <div className="m-3 rounded-2xl border border-line bg-surface-2 p-4">
          <p className="text-sm font-semibold">{t({ en: "Demo data", es: "Datos de muestra" })}</p>
          <p className="mt-1 text-xs text-muted">{t({ en: "Sample office. Nothing here is a real person.", es: "Oficina de muestra. Nadie aquí es una persona real." })}</p>
          <Link href="/sign-in" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
            {t({ en: "Log in to your office", es: "Entrar a su oficina" })}
          </Link>
        </div>
      )}
      <div className="border-t border-line px-4 pt-3">
        <LangToggle className="w-full justify-center" />
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{account ? initials(account) : "AM"}</span>
          <span className="truncate">{account ? account.name ?? account.email : "Ana M."}</span>
        </span>
        <span className="flex items-center">
          <ThemeToggle tooltipSide="top" />
          {account && (
            <form action={signOut}>
              <IconButton label={t({ en: "Log out", es: "Salir" })} type="submit" tooltipSide="top">
                <LogOut className="size-5" />
              </IconButton>
            </form>
          )}
        </span>
      </div>
    </aside>
  );
}

export function AppTopbar({ account }: { account?: Account }) {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const pathname = usePathname();
  const mod = useModKey();
  const nav = navFor(account);
  return (
    <div className="sticky top-0 z-30 border-b border-line bg-bg lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Logo href="/app" />
        <span className="flex items-center">
          <LangToggle compact />
          <IconButton label={t({ en: "Search", es: "Buscar" })} shortcut={mod} onClick={openSearch}>
            <Search className="size-5" />
          </IconButton>
          <ThemeToggle tooltipSide="left" />
          {account && (
            <form action={signOut}>
              <IconButton label={t({ en: "Log out", es: "Salir" })} type="submit" tooltipSide="left">
                <LogOut className="size-5" />
              </IconButton>
            </form>
          )}
        </span>
      </div>
      <nav aria-label={t({ en: "Console", es: "Consola" })} className="flex gap-2 overflow-x-auto px-3 pb-2">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium",
              isActive(pathname, n.href) ? "bg-brand text-brand-ink" : "bg-surface-2 text-muted",
            )}
          >
            <n.icon aria-hidden="true" className="size-4" /> {t(n.label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
