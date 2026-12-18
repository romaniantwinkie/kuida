import { redirect } from "next/navigation";

/** Where an offer alert opens: the caregiver's offers, scrolled to this one. Sign-in happens on /c if needed. */
export default async function OfferLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const safe = /^[0-9a-f-]{36}$/i.test(id) ? id : "";
  redirect(safe ? `/c?offer=${safe}#offer-${safe}` : "/c");
}
