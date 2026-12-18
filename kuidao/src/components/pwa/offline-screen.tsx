"use client";

import { RotateCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";

export function OfflineScreen() {
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <WifiOff aria-hidden="true" className="size-8 text-muted" />
      <h1 className="mt-4 text-2xl font-semibold">{t({ en: "You're offline", es: "No tienes conexión" })}</h1>
      <p className="mt-2 text-sm text-muted">
        {t({
          en: "Cercana needs the internet to show your offers and documents. Shift offers still reach you by text.",
          es: "Cercana necesita internet para mostrar tus ofertas y documentos. Las ofertas de turno te siguen llegando por texto.",
        })}
      </p>
      <Button className="mt-6" onClick={() => location.reload()}>
        <RotateCw aria-hidden="true" className="size-4" /> {t({ en: "Try again", es: "Intentar de nuevo" })}
      </Button>
    </main>
  );
}
