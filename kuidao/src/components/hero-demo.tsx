"use client";

import { useEffect, useState } from "react";
import { Check, Send } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type Tone } from "@/components/ui/badge";
import { ScoreRing } from "@/components/ui/score-ring";
import { avatarUri } from "@/lib/avatar";
import { useT } from "@/lib/i18n";

type Copy = { en: string; es: string };

const ROWS: { name: string; meta: Copy; score: number }[] = [
  { name: "Xiomara R.", meta: { en: "HHA · 0.5 mi · works with you", es: "HHA · 0.5 mi · ya trabaja con ustedes" }, score: 96 },
  { name: "Lázaro P.", meta: { en: "CNA · 0.6 mi · Spanish, English", es: "CNA · 0.6 mi · español, inglés" }, score: 88 },
  { name: "Niurka D.", meta: { en: "HHA · 0.6 mi · Spanish", es: "HHA · 0.6 mi · español" }, score: 84 },
  { name: "Gisela N.", meta: { en: "HHA · 3.8 mi · Spanish, English", es: "HHA · 3.8 mi · español, inglés" }, score: 71 },
];

const S = {
  ready: [{ en: "Ready", es: "Lista" }, "muted"],
  sent: [{ en: "Waiting for a reply", es: "Esperando respuesta" }, "info"],
  passed: [{ en: "Passed", es: "No puede" }, "muted"],
  took: [{ en: "Took the shift", es: "Tomó el turno" }, "ok"],
  closed: [{ en: "Closed", es: "Cerrada" }, "muted"],
  notSent: [{ en: "Not texted", es: "Sin texto" }, "muted"],
} satisfies Record<string, [Copy, Tone]>;

// The same statuses the live Text offers panel shows. Plays once.
const FRAMES: Array<Array<[Copy, Tone]>> = [
  [S.ready, S.ready, S.ready, S.ready],
  [S.sent, S.sent, S.sent, S.notSent],
  [S.passed, S.sent, S.sent, S.notSent],
  [S.passed, S.took, S.closed, S.notSent],
];

export function HeroDemo() {
  const t = useT();
  const [frame, setFrame] = useState(0);
  const [run, setRun] = useState(0);
  // Plays once (no infinite loop). Reduced motion: jump to the result.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFrame(FRAMES.length - 1);
      return;
    }
    setFrame(0);
    const id = setInterval(() => setFrame((f) => (f < FRAMES.length - 1 ? f + 1 : f)), 1600);
    return () => clearInterval(id);
  }, [run]);
  const filled = frame >= FRAMES.length - 1;

  return (
    <div className="relative sm:pb-24">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-lift">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="eyebrow">{t({ en: "Call-out · Little Havana 33135", es: "Ausencia · Little Havana 33135" })}</p>
            <p className="mt-1 font-semibold">{t({ en: "HHA · Tue 8 AM–2 PM · $18–20/h", es: "HHA · mar 8 a. m.–2 p. m. · $18–20/h" })}</p>
          </div>
          <Badge tone={filled ? "ok" : "accent"} dot>
            {filled ? t({ en: "Filled", es: "Cubierto" }) : t({ en: "Open", es: "Abierto" })}
          </Badge>
        </div>
        <ul className="divide-y divide-line" aria-live="polite">
          {ROWS.map((r, i) => {
            const [label, tone] = FRAMES[frame][i];
            const took = label === S.took[0];
            return (
              <li key={r.name} className={`flex items-center gap-3 px-5 py-3 transition-colors duration-300 ${took ? "bg-ok/10" : ""}`}>
                <ScoreRing score={r.score} size={38} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatarUri(r.name)} alt="" className="size-9 shrink-0 rounded-full object-cover ring-1 ring-line" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="truncate text-xs text-muted">{t(r.meta)}</p>
                </div>
                <Badge tone={tone} dot={tone !== "muted"}>
                  {t(label)}
                </Badge>
              </li>
            );
          })}
        </ul>
        <div className="flex min-h-14 items-center gap-3 border-t border-line bg-surface-2 px-5 py-2 text-sm">
          {filled ? (
            <>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ok text-bg">
                <Check aria-hidden="true" className="size-3.5" />
              </span>
              <span className="flex-1">
                {t({
                  en: "Example: Lázaro replied 1 first. You get an email and send them the visit details.",
                  es: "Ejemplo: Lázaro respondió 1 primero. Usted recibe un correo y le envía los detalles de la visita.",
                })}
              </span>
              <button type="button" onClick={() => setRun((x) => x + 1)} className="min-h-11 shrink-0 rounded-full px-3 text-sm font-medium text-brand hover:bg-surface">
                {t({ en: "Replay", es: "Repetir" })}
              </button>
            </>
          ) : (
            <>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
                <Send aria-hidden="true" className="size-3.5" />
              </span>
              <span>{t({ en: "Texted to the 3 you picked, each in their language", es: "Enviado a los 3 que eligió, cada uno en su idioma" })}</span>
            </>
          )}
        </div>
      </div>
      <div className="absolute -bottom-16 right-4 hidden w-64 rounded-2xl border border-line bg-surface p-3 shadow-lift sm:block">
        <div className="flex items-center gap-2">
          <Avatar name="Lazaro P" className="size-7 text-xs" />
          <p className="text-xs font-semibold">{t({ en: "Text to Lázaro (Spanish)", es: "Texto a Lázaro (español)" })}</p>
        </div>
        <p lang="es" className="mt-2 rounded-xl rounded-tl-sm bg-surface-2 px-3 py-2 text-xs leading-relaxed">
          Cercana: Nuevo turno de Mangrove Lane: mar 8 a. m.–2 p. m., Little Havana 33135, HHA, $18-20/h. Responda 1 para aceptar o 2 para rechazar.
        </p>
        <p className="ml-auto mt-2 w-fit rounded-xl rounded-tr-sm bg-brand px-3 py-2 text-xs font-semibold text-brand-ink">1</p>
      </div>
    </div>
  );
}
