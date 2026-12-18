import { Check, Minus } from "lucide-react";
import { FoundingOfferBanner } from "@/components/founding-offer";
import { PricingCards } from "@/components/pricing-cards";

export const metadata = { title: "Pricing" };

const ROWS: Array<[string, boolean | string, boolean | string, boolean | string]> = [
  ["Ranked matches with score breakdown", true, true, true],
  ["Map + 7-day availability search", true, true, true],
  ["Result cap per search", "15", "Unlimited", "Unlimited"],
  ["Automated outreach waves", false, true, true],
  ["Auto-backfill on decline", false, true, true],
  ["Credential guardrails", "Flags only", true, true],
  ["Coordinator copilot", false, true, true],
  ["Morning brief", false, true, true],
  ["Contractor forms signed on the phone", false, true, true],
  ["Shared roster across locations", false, false, true],
];

function Cell({ v }: { v: boolean | string }) {
  if (v === true)
    return (
      <>
        <Check aria-hidden="true" className="mx-auto size-4 text-brand" />
        <span className="sr-only">Included</span>
      </>
    );
  if (v === false)
    return (
      <>
        <Minus aria-hidden="true" className="mx-auto size-4 text-muted" />
        <span className="sr-only">Not included</span>
      </>
    );
  return <span className="text-xs">{v}</span>;
}

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="text-center">
        <p className="eyebrow">Pricing</p>
        <h1 className="mt-3 font-display text-5xl tracking-tight">Simple, per location.</h1>
        <p className="mt-3 text-muted">Unlimited shifts on every plan. No per-caregiver fees. Cancel any month.</p>
      </div>
      <FoundingOfferBanner className="mt-12" />
      <div className="mt-10">
        <PricingCards />
      </div>
      <div className="mt-16 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-5 py-4 font-semibold">Compare plans</th>
              {["Search", "Pro", "Network"].map((h) => (
                <th key={h} className="w-28 px-3 py-4 text-center font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ROWS.map(([label, ...cells]) => (
              <tr key={label}>
                <td className="px-5 py-3 text-muted">{label}</td>
                {cells.map((c, i) => (
                  <td key={i} className="px-3 py-3 text-center">
                    <Cell v={c} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
