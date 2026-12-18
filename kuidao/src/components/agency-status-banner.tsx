import { PauseCircle, ShieldCheck } from "lucide-react";

/** Shown on every console page while the office's license isn't verified, with the reason in plain words when there is one. */
export function AgencyStatusBanner({ status, reason }: { status: "pending" | "approved" | "suspended"; reason: string | null }) {
  if (status === "approved") return null;
  const suspended = status === "suspended";
  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
      {suspended ? <PauseCircle className="mt-0.5 size-5 shrink-0 text-warn" /> : <ShieldCheck className="mt-0.5 size-5 shrink-0 text-info" />}
      <div>
        <p className="font-semibold">{suspended ? "Connecting and text offers are paused for your office." : "We're checking your agency license."}</p>
        {reason && <p className="mt-1">{reason}</p>}
        <p className="mt-1 text-muted">
          {suspended
            ? "Your shifts and team are still here. Reply to the email we sent about your license check and we'll sort it out with you."
            : "This usually takes one business day. You can add shifts and invite your team now. Caregiver profiles and text offers open once you're verified."}
        </p>
      </div>
    </div>
  );
}
