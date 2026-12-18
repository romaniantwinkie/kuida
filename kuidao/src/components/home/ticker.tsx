"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Slow scrolling strip of short facts. A visible Pause button stops it (WCAG 2.2.2), hover pauses it too,
 * and it is static under reduced motion. Screen readers get the list once.
 */
export function Ticker({ items, className }: { items: string[]; className?: string }) {
  const [paused, setPaused] = useState(false);
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <li key={i} className="flex items-center whitespace-nowrap px-6 text-sm font-medium">
          {t}
          <span className="ml-12 size-1.5 rounded-full bg-brand-ink/60" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn("relative overflow-hidden border-y border-brand bg-brand py-3 text-brand-ink", className)}>
      <div className="cercana-marquee flex w-max" data-paused={paused || undefined}>
        {row(false)}
        {row(true)}
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play the scrolling facts" : "Pause the scrolling facts"}
        aria-pressed={paused}
        className="cercana-marquee-toggle absolute inset-y-0 right-0 inline-grid w-11 place-items-center bg-brand text-brand-ink focus-visible:outline-brand-ink focus-visible:-outline-offset-4"
      >
        {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
      </button>
    </div>
  );
}
