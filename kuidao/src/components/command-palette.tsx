"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, CornerDownLeft, FileClock, Home, Search, Settings, User, UserPlus, Users } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { CAREGIVERS, clientById, SHIFTS, shiftLabel } from "@/lib/data";
import { cn } from "@/lib/cn";
import { useLang, type Lang } from "@/lib/i18n";

type Item = { id: string; label: string; hint: string; href: string; icon: React.ComponentType<{ className?: string }> };

const pagesFor = (lang: Lang): Item[] => {
  const es = lang === "es";
  const hint = es ? "Página" : "Page";
  return [
    { id: "p-today", label: es ? "Hoy" : "Today", hint, href: "/app", icon: Home },
    { id: "p-shifts", label: es ? "Turnos" : "Shifts", hint, href: "/app/shifts", icon: CalendarRange },
    { id: "p-new", label: es ? "Agregar un turno" : "Add a shift", hint, href: "/app/shifts?new=1", icon: CalendarRange },
    { id: "p-find", label: es ? "Buscar cuidadores por dirección" : "Find caregivers by address", hint, href: "/app/search", icon: Search },
    { id: "p-roster", label: es ? "Personal" : "Roster", hint, href: "/app/roster", icon: Users },
    { id: "p-log", label: es ? "Registro" : "Record", hint, href: "/app/compliance", icon: FileClock },
    { id: "p-docs", label: es ? "Documentos requeridos y plan" : "Required documents and plan", hint, href: "/app/settings", icon: Settings },
    { id: "p-team", label: es ? "Equipo" : "Team", hint, href: "/app/team", icon: UserPlus },
  ];
};

/** The public demo also searches its sample shifts and caregivers. A signed-in office only gets pages, never sample data. */
const demoItems = (lang: Lang): Item[] => [
  ...pagesFor(lang).filter((p) => p.id !== "p-team"),
  ...SHIFTS.map((s) => ({ id: s.id, label: `${clientById(s.clientId).alias} · ${s.role} · ${shiftLabel(s)}`, hint: lang === "es" ? "Turno" : "Shift", href: `/app/shifts/${s.id}`, icon: CalendarRange })),
  ...CAREGIVERS.map((c) => ({ id: c.id, label: `${c.firstName} ${c.lastInitial}. · ${c.role} · ${c.area}`, hint: lang === "es" ? "Cuidador" : "Caregiver", href: `/app/search`, icon: User })),
];

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Platform-aware shortcut label, resolved after mount to avoid hydration mismatch. */
export function useModKey() {
  const [k, setK] = useState("Ctrl K");
  useEffect(() => setK(isMac() ? "⌘K" : "Ctrl K"), []);
  return k;
}

/** ⌘K / Ctrl+K: jump to any page, shift or caregiver. */
export function CommandPalette({ live = false }: { live?: boolean }) {
  const [lang] = useLang();
  const es = lang === "es";
  const PAGES = useMemo(() => pagesFor(lang), [lang]);
  const ITEMS = useMemo(() => (live ? PAGES : demoItems(lang)), [live, PAGES, lang]);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("cercana:command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("cercana:command", onOpen);
    };
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? ITEMS.filter((i) => i.label.toLowerCase().includes(s)) : PAGES).slice(0, 8);
  }, [q, ITEMS, PAGES]);

  function go(i: Item) {
    setOpen(false);
    setQ("");
    router.push(i.href);
  }

  return (
    <Dialog open={open} onClose={() => setOpen(false)} label={es ? "Buscar en Cercana" : "Search Cercana"}>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="size-4 text-muted" aria-hidden="true" />
        <label htmlFor="cmdk" className="sr-only">
          {es ? "Buscar páginas, turnos y cuidadores" : "Search pages, shifts and caregivers"}
        </label>
        <input
          id="cmdk"
          data-autofocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              go(results[active]);
            }
          }}
          placeholder={es ? "Buscar páginas, turnos y cuidadores" : live ? "Search pages" : "Search pages, shifts and caregivers"}
          className="min-h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmdk-list"
          aria-activedescendant={results[active] ? `cmdk-${results[active].id}` : undefined}
        />
      </div>
      <ul id="cmdk-list" role="listbox" className="max-h-80 overflow-y-auto p-2">
        {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{es ? `Nada coincide con “${q}”.` : `Nothing matches “${q}”.`}</li>}
        {results.map((r, i) => (
          <li
            key={r.id}
            id={`cmdk-${r.id}`}
            role="option"
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              go(r);
            }}
            className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm", i === active && "bg-surface-2")}
          >
            <r.icon className="size-4 text-muted" />
            <span className="flex-1 truncate">{r.label}</span>
            <span className="text-xs text-muted">{r.hint}</span>
            {i === active && <CornerDownLeft className="size-4 text-muted" aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
