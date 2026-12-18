"use client";

import { usePathname } from "next/navigation";
import { Info } from "lucide-react";
import { useT } from "@/lib/i18n";

const NOT_LIVE_YET = ["/app/messages", "/app/copilot"];

/** For signed-in offices: marks pages that still show sample data until they connect to the account. */
export function SampleDataBanner() {
  const path = usePathname();
  const t = useT();
  if (!NOT_LIVE_YET.some((p) => path.startsWith(p))) return null;
  return (
    <p className="mb-6 flex items-start gap-3 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-muted" />
      <span>
        <b className="font-semibold">{t({ en: "Sample data.", es: "Datos de muestra." })}</b>{" "}
        {t({
          en: "This page isn't connected to your office yet. Your shifts, roster, record and team are live.",
          es: "Esta página aún no está conectada a su oficina. Sus turnos, su personal, su registro y su equipo sí son reales.",
        })}
      </span>
    </p>
  );
}
