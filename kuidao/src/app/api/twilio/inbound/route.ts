import { LIVE } from "@/server/db";
import { handleInbound } from "@/server/offers";
import { toE164, twiml } from "@/server/sms-core";
import { twilioForm } from "../verify";

export const dynamic = "force-dynamic";

/** Twilio posts every text sent to the Cercana number here. The answer is TwiML with the reply, if any. */
export async function POST(req: Request) {
  if (!LIVE) return new Response("Not available", { status: 503 });
  const p = await twilioForm(req, "/api/twilio/inbound");
  if (!p) return new Response("Forbidden", { status: 403 });
  const from = toE164(p.From) ?? p.From;
  if (!from) return new Response(twiml(null), { headers: { "content-type": "text/xml" } });
  const reply = await handleInbound(from, p.Body ?? "", p.MessageSid ?? null);
  return new Response(twiml(reply), { headers: { "content-type": "text/xml" } });
}
