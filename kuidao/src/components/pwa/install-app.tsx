"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const KEY = "cercana-install-dismissed";

/**
 * "Put Cercana on your home screen". Android and desktop Chrome get the browser's own install sheet;
 * iPhone gets the two taps Safari needs. Hidden once installed or dismissed.
 */
export function InstallApp() {
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "1";
    } catch {}
    if (standalone || dismissed) return;
    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
    setIos(isIos);
    if (isIos) setHidden(false);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden) return null;
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setHidden(true);
  };

  return (
    <section className="relative rounded-3xl border border-line bg-surface p-5 pr-14" aria-labelledby="install-app">
      <button
        type="button"
        onClick={dismiss}
        aria-label={t({ en: "Not now", es: "Ahora no" })}
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pwa/icon-192.png" alt="" className="size-12 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p id="install-app" className="font-semibold">
            {t({ en: "Put Cercana on your home screen", es: "Pon Cercana en tu pantalla de inicio" })}
          </p>
          <p className="mt-1 text-sm text-muted">
            {ios
              ? t({ en: "In Safari, tap Share, then “Add to Home Screen”. It opens like any app.", es: "En Safari, toca Compartir y luego “Agregar a inicio”. Se abre como cualquier app." })
              : t({ en: "It opens like any app, and your documents are one tap away.", es: "Se abre como cualquier app y tus documentos quedan a un toque." })}
          </p>
        </div>
      </div>
      {ios ? (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          <Share aria-hidden="true" className="size-4 shrink-0 text-brand" />
          {t({ en: "Share → Add to Home Screen", es: "Compartir → Agregar a inicio" })}
        </p>
      ) : (
        prompt && (
          <Button
            className="mt-4 w-full"
            onClick={async () => {
              await prompt.prompt();
              const r = await prompt.userChoice;
              if (r.outcome === "accepted") setHidden(true);
              setPrompt(null);
            }}
          >
            <Download aria-hidden="true" className="size-4" /> {t({ en: "Install the app", es: "Instalar la app" })}
          </Button>
        )
      )}
    </section>
  );
}
