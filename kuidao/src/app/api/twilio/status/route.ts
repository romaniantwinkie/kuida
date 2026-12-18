import { LIVE, sql } from "@/server/db";
import { twilioForm } from "../verify";

export const dynamic = "force-dynamic";

/** Twilio's delivery updates for texts Cercana sent. A failed offer text marks that offer failed. */
export async function POST(req: Request) {
  if (!LIVE) return new Response("Not available", { status: 503 });
  const p = await twilioForm(req, "/api/twilio/status");
  if (!p) return new Response("Forbidden", { status: 403 });
  const sid = p.MessageSid, status = p.MessageStatus;
  if (sid && status) {
    const [m] = await sql<{ offerId: string | null }[]>`
      update sms_messages set status = ${status}, error_code = ${p.ErrorCode ?? null}, updated_at = now()
      where provider_sid = ${sid} returning offer_id`;
    if (m?.offerId && (status === "failed" || status === "undelivered")) {
      await sql`update shift_offers set status = 'failed' where id = ${m.offerId} and status = 'sent'`;
    }
  }
  return new Response(null, { status: 204 });
}
