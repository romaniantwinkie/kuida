import "server-only";
import { sql } from "./db";

// Twilio settings come from the env file. Without them, texts are logged instead of sent,
// the same way mail.ts logs email when SMTP_URL is missing.
const SID = process.env.TWILIO_ACCOUNT_SID;
const TOKEN = process.env.TWILIO_AUTH_TOKEN;
const SERVICE = process.env.TWILIO_MESSAGING_SERVICE_SID;
const FROM = process.env.TWILIO_FROM_NUMBER;

export const SMS_LIVE = Boolean(SID && TOKEN && (SERVICE || FROM));
export const TWILIO_AUTH_TOKEN = TOKEN;

const appUrl = () => (process.env.APP_URL ?? "http://localhost:3001").replace(/\/+$/, "");

/** The public URL Twilio posts to. Behind the tunnel the request URL is internal, so build it from APP_URL. */
export function webhookUrl(path: string) {
  return `${appUrl()}${path}`;
}

export function supportContact() {
  const host = appUrl().replace(/^https?:\/\//, "");
  const fromMail = /<([^>]+)>/.exec(process.env.MAIL_FROM ?? "")?.[1];
  return { host, email: process.env.SUPPORT_EMAIL ?? fromMail ?? `support@${host}` };
}

export type SendResult = { ok: true; sid: string | null } | { ok: false; reason: "suppressed" | "failed"; error?: string };

/**
 * Sends one text and records it. Never texts a number that sent STOP.
 * Replies to an inbound text go back as TwiML instead (see logSms).
 */
export async function sendSms(phone: string, body: string, opts: { offerId?: string; logBody?: string } = {}): Promise<SendResult> {
  // logBody replaces the stored copy, so a sign-in code never sits in the message log.
  const stored = opts.logBody ?? body;
  const [blocked] = await sql`select 1 from sms_suppressions where phone = ${phone}`;
  if (blocked) return { ok: false, reason: "suppressed" };

  if (!SMS_LIVE) {
    console.log(`[sms] (not sent, no Twilio keys) to ${phone.slice(0, -4)}••••: ${body}`);
    await logSms("out", phone, stored, { offerId: opts.offerId, status: "simulated" });
    return { ok: true, sid: null };
  }

  const form = new URLSearchParams({ To: phone, Body: body, StatusCallback: webhookUrl("/api/twilio/status") });
  if (SERVICE) form.set("MessagingServiceSid", SERVICE);
  else form.set("From", FROM!);
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${SID}:${TOKEN}`).toString("base64")}` },
      body: form,
    });
    const data = (await res.json().catch(() => ({}))) as { sid?: string; status?: string; code?: number; message?: string };
    if (!res.ok || !data.sid) {
      await logSms("out", phone, stored, { offerId: opts.offerId, status: "failed", errorCode: data.code ? String(data.code) : String(res.status) });
      return { ok: false, reason: "failed", error: data.message ?? `Twilio answered ${res.status}` };
    }
    await logSms("out", phone, stored, { offerId: opts.offerId, status: data.status ?? "queued", sid: data.sid });
    return { ok: true, sid: data.sid };
  } catch (e) {
    await logSms("out", phone, stored, { offerId: opts.offerId, status: "failed", errorCode: "network" });
    return { ok: false, reason: "failed", error: (e as Error).message };
  }
}

export async function logSms(
  direction: "in" | "out",
  phone: string,
  body: string,
  o: { offerId?: string | null; status: string; sid?: string | null; errorCode?: string },
) {
  await sql`
    insert into sms_messages (direction, phone, body, offer_id, provider_sid, status, error_code)
    values (${direction}, ${phone}, ${body}, ${o.offerId ?? null}, ${o.sid ?? null}, ${o.status}, ${o.errorCode ?? null})
    on conflict (provider_sid) do nothing`;
}
