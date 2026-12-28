"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/cn";

const VIDEOS = {
  en: { file: "cercana-agency", tab: "English", watch: "Watch the video", label: "Meet Cercana, a 40-second video for home care agencies" },
  es: { file: "cercana-agency-es", tab: "Español", watch: "Ver el video", label: "Conozca Cercana, un video de 45 segundos para agencias de cuidado en casa" },
} as const;
type Lang = keyof typeof VIDEOS;

/** The agency video, in English or Spanish. Nothing downloads or plays until the visitor presses play; captions are on by default. */
export function IntroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [started, setStarted] = useState(false);
  const v = VIDEOS[lang];

  const start = () => {
    setStarted(true);
    ref.current?.play().catch(() => setStarted(false));
    ref.current?.focus();
  };

  return (
    <div>
      <div className="mb-6 flex justify-center">
        <div role="group" aria-label="Video language" className="inline-flex rounded-full border border-line bg-surface-2 p-1">
          {(Object.keys(VIDEOS) as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={lang === l}
              onClick={() => {
                if (l === lang) return;
                setLang(l);
                setStarted(false);
              }}
              className={cn("min-h-11 rounded-full px-5 text-sm font-medium transition-colors", lang === l ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink")}
            >
              {VIDEOS[l].tab}
            </button>
          ))}
        </div>
      </div>
      <div className="relative aspect-video overflow-hidden rounded-3xl border border-line bg-surface-2 shadow-lift">
        <video
          key={lang}
          ref={ref}
          src={`/brand/${v.file}.mp4`}
          poster={`/brand/${v.file}.jpg`}
          controls={started}
          playsInline
          preload="none"
          className="size-full"
          lang={lang}
          aria-label={v.label}
        >
          <track kind="captions" src={`/brand/${v.file}.vtt`} srcLang={lang} label={v.tab} default />
        </video>
        {!started && (
          <button type="button" lang={lang} onClick={start} className="group absolute inset-0">
            <span className="absolute left-1/2 top-[68%] inline-flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-brand px-5 font-semibold text-brand-ink shadow-lift transition-transform group-hover:scale-105 sm:min-h-14 sm:gap-3 sm:px-7 sm:text-lg">
              <Play className="size-5 fill-current" /> {v.watch}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
