"use client";

import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";

export type Lang = "en" | "es";

const KEY = "cercana-lang";
const listeners = new Set<() => void>();
let current: Lang | null = null;

/** The server reads this cookie so server-rendered pages (the agency console) come out in the same language. */
function writeCookie(l: Lang) {
  try {
    document.cookie = `${KEY}=${l}; path=/; max-age=31536000; samesite=lax`;
  } catch {}
}

function read(): Lang {
  if (current) return current;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "es") {
      if (!document.cookie.includes(`${KEY}=${saved}`)) writeCookie(saved);
      return (current = saved);
    }
  } catch {}
  current = typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
  return current;
}

/** The language the server rendered with (from the cookie), so server HTML and the first client render agree. */
const ServerLang = createContext<Lang>("en");
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return createElement(ServerLang.Provider, { value: lang }, children);
}

/** English / Spanish, remembered per browser (localStorage, mirrored in a cookie for server-rendered pages). */
export function useLang() {
  const initial = useContext(ServerLang);
  const lang = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => initial,
  );
  const set = (l: Lang) => {
    current = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {}
    writeCookie(l);
    document.documentElement.lang = l;
    listeners.forEach((x) => x());
  };
  return [lang, set] as const;
}

/** Pick the string for the current language from an { en, es } pair. */
export function useT() {
  const [lang] = useLang();
  return <T,>(pair: { en: T; es: T }) => pair[lang];
}
