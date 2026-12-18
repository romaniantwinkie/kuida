"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** "7:12 AM in Miami · 14 open shifts within 15 mi". The time ticks on the viewer's clock; `detail` is computed on the server from real data. */
export function LiveStatus({ city, tz, detail, className }: { city: string; tz: string; detail: string; className?: string }) {
  const [lang] = useLang();
  const fmt = () => new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date());
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    setNow(fmt());
    const id = setInterval(() => setNow(fmt()), 20_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tz, lang]);
  return (
    <p className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted", className)}>
      <span aria-hidden="true" className="relative inline-flex size-2 rounded-full bg-ok" />
      <span className="tabular-nums">{now ?? " "}</span>
      <span>
        {lang === "es" ? "en" : "in"} {city}
      </span>
      <span aria-hidden="true">·</span>
      <span>{detail}</span>
    </p>
  );
}
