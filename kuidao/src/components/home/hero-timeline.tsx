"use client";

import { useEffect, useState } from "react";
import { MailCheck, PhoneMissed, Send } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/cn";

const STEPS = [
  { t: "5:31", icon: PhoneMissed, title: { en: "Call-out", es: "Ausencia" }, body: { en: "Little Havana · HHA · 8–2", es: "Little Havana · HHA · 8–2" } },
  { t: "5:33", icon: Send, title: { en: "3 texts sent", es: "3 textos enviados" }, body: { en: "English or Spanish", es: "En inglés o español" } },
  { t: "5:37", icon: MailCheck, title: { en: "Filled", es: "Cubierto" }, body: { en: "First “1” takes it", es: "El primer “1” lo toma" } },
];

/** One shift's morning, start to finish. Steps light up once; static under reduced motion. */
export function HeroTimeline({ className }: { className?: string }) {
  const t = useT();
  const [step, setStep] = useState(STEPS.length - 1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setStep(0);
    const id = setInterval(() => setStep((s) => (s < STEPS.length - 1 ? s + 1 : s)), 1600);
    return () => clearInterval(id);
  }, []);
  return (
    <figure className={cn("max-w-lg", className)}>
      <div className="relative grid grid-cols-3 gap-2">
        <div className="absolute left-[16.6%] right-[16.6%] top-[19px] h-0.5 rounded-full bg-line" aria-hidden="true">
          <div className="h-full origin-left rounded-full bg-brand transition-transform duration-300 ease-out" style={{ transform: `scaleX(${step / (STEPS.length - 1)})` }} />
        </div>
        {STEPS.map((s, i) => {
          const on = i <= step;
          return (
            <div key={s.t} className="relative flex flex-col items-center text-center">
              <span className={cn("grid size-10 place-items-center rounded-full border-2 bg-surface transition-colors duration-300", on ? (i === STEPS.length - 1 ? "border-ok text-ok" : "border-brand text-brand") : "border-line text-muted")}>
                <s.icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />
              </span>
              <span className="mt-2 font-mono text-xs tabular-nums text-muted">{s.t}</span>
              <span className={cn("text-sm font-semibold transition-colors", on ? "text-ink" : "text-muted")}>{t(s.title)}</span>
              <span className="mt-0.5 text-xs text-muted">{t(s.body)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">
        {t({ en: "Example morning: six minutes, no phone tree. You schedule the visit as usual.", es: "Una mañana de ejemplo: seis minutos, sin llamar uno por uno. Usted agenda la visita como siempre." })}
      </figcaption>
    </figure>
  );
}
