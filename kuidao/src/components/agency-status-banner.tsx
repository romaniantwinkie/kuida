import { PauseCircle, ShieldCheck } from "lucide-react";
import type { Lang } from "@/lib/i18n";

/** Shown on every console page while the office's license isn't verified, with the reason in plain words when there is one. */
export function AgencyStatusBanner({ status, reason, lang = "en" }: { status: "pending" | "approved" | "suspended"; reason: string | null; lang?: Lang }) {
  if (status === "approved") return null;
  const t = (c: { en: string; es: string }) => c[lang];
  const suspended = status === "suspended";
  return (
    <div role="status" className={`mb-6 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${suspended ? "border-warn/40 bg-warn/5" : "border-line bg-surface"}`}>
      {suspended ? <PauseCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn" /> : <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />}
      <div>
        <p className="font-semibold">
          {suspended
            ? t({ en: "Your office is suspended. Connecting and shift offers are off.", es: "Su oficina está suspendida. Las conexiones y las ofertas de turno están desactivadas." })
            : t({ en: "We're checking your agency license.", es: "Estamos revisando la licencia de su agencia." })}
        </p>
        {reason && (
          <p className="mt-1">
            {suspended ? t({ en: "Reason: ", es: "Motivo: " }) : ""}
            {reason}
          </p>
        )}
        <p className="mt-1 text-muted">
          {suspended
            ? t({
                en: "Your shifts, team and record are still here. Reply to the email we sent about your license and we'll sort it out with you.",
                es: "Sus turnos, su equipo y su registro siguen aquí. Responda al correo que le enviamos sobre su licencia y lo resolvemos con usted.",
              })
            : t({
                en: "This usually takes one business day. You can add shifts and invite your team now. Caregiver profiles and shift offers open once you're verified.",
                es: "Esto suele tardar un día hábil. Ya puede agregar turnos e invitar a su equipo. Los perfiles de cuidadores y las ofertas de turno se abren cuando esté verificada.",
              })}
        </p>
      </div>
    </div>
  );
}
