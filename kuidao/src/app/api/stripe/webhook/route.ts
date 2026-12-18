import { applyStripeEvent } from "@/server/billing";
import { validStripeSignature } from "@/server/billing-core";

export const dynamic = "force-dynamic";

/** Stripe webhook: subscription created/updated/deleted, checkout completed, payment failed. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Billing is not set up", { status: 503 });
  const body = await req.text();
  if (!validStripeSignature(req.headers.get("stripe-signature"), body, secret)) return new Response("Bad signature", { status: 400 });
  try {
    await applyStripeEvent(JSON.parse(body));
  } catch (e) {
    console.error("[stripe] webhook failed", e);
    return new Response("Error", { status: 500 }); // Stripe retries
  }
  return new Response(null, { status: 204 });
}
