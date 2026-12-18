"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SegmentIndicator } from "@/components/ui/segment-indicator";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** EN / ES switch. Refreshes server-rendered parts so the whole page switches. */
export function LangToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [lang, setLang] = useLang();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  // Keep <html lang> in step with the saved choice, so screen readers pronounce Spanish as Spanish on first load too.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <div ref={ref} role="group" aria-label="Language · Idioma" className={cn("relative inline-flex shrink-0 rounded-full border border-line bg-surface-2 p-0.5", className)}>
      <SegmentIndicator container={ref} deps={[lang]} />
      {(["en", "es"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          data-active={lang === l}
          aria-label={compact ? (l === "en" ? "English" : "Español") : undefined}
          onClick={() => {
            if (l === lang) return;
            setLang(l);
            router.refresh();
          }}
          className={cn(
            "relative z-10 min-h-11 whitespace-nowrap rounded-full text-sm font-medium transition-colors", compact ? "min-w-11 px-3" : "px-4",
            lang === l ? "text-ink" : "text-muted hover:text-ink",
          )}
        >
          {compact ? l.toUpperCase() : l === "en" ? "English" : "Español"}
        </button>
      ))}
    </div>
  );
}
