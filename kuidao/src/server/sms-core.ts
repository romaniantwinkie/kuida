// Pure texting logic: phone numbers, keywords, message wording and Twilio's signature check.
// No database or framework imports, so it can be tested with plain Node.
import { createHmac, timingSafeEqual } from "node:crypto";

export type Lang = "en" | "es";

/** US mobile numbers to E.164 (+1XXXXXXXXXX). Returns null for anything else. */
export function toE164(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10 && /^[2-9]\d{2}[2-9]/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1") && /^1[2-9]\d{2}[2-9]/.test(digits)) return `+${digits}`;
  return null;
}

// Keywords match the 10DLC registration. Carriers expect the keyword alone, any case.
const STOP = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "PARAR", "CANCELAR"];
const START = ["START", "UNSTOP", "YES"];
const HELP = ["HELP", "INFO", "AYUDA"];
const SPANISH = ["PARAR", "CANCELAR", "AYUDA"];

export type Inbound =
  | { kind: "stop" | "start" | "help"; lang: Lang | null }
  | { kind: "accept" | "decline" | "other"; lang: null };

export function classifyInbound(body: string): Inbound {
  const word = body
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/^[\s"'“”.!¡¿?]+|[\s"'“”.!¡¿?]+$/g, "")
    .toUpperCase();
  const lang: Lang | null = SPANISH.includes(word) ? "es" : null;
  if (STOP.includes(word)) return { kind: "stop", lang };
  if (START.includes(word)) return { kind: "start", lang };
  if (HELP.includes(word)) return { kind: "help", lang };
  if (word === "1") return { kind: "accept", lang: null };
  if (word === "2") return { kind: "decline", lang: null };
  return { kind: "other", lang: null };
}

/** Exactly what the caregiver ticks on the web. Saved with each opt-in as proof of consent. */
export const CONSENT_WORDING: Record<Lang, string> = {
  en: "Text me shift offers, shift updates, document reminders and sign-in codes from Cercana at this number. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out. Consent is not required to use Cercana. See our Terms and Privacy Policy.",
  es: "Envíenme por texto ofertas de turnos, avisos de turnos, recordatorios de documentos y códigos de acceso de Cercana a este número. La frecuencia de mensajes varía. Pueden aplicarse tarifas de mensajes y datos. Responda AYUDA para ayuda o STOP para cancelar. No es necesario aceptar para usar Cercana. Vea nuestros Términos y Política de privacidad.",
};

export type OfferFields = {
  agency: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  area: string;
  zip: string;
  role: string;
  payMin: number;
  payMax: number;
};

const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** "Tue", "Dec 23", "7:00am" in the agency's time zone. */
export function shiftParts(startsAt: Date, endsAt: Date, timeZone: string, lang: Lang) {
  const loc = lang === "es" ? "es-US" : "en-US";
  const fmt = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat(loc, { timeZone, ...o }).format(d);
  const time = (d: Date) =>
    fmt({ hour: "numeric", minute: "2-digit", hour12: true }, d).replace(/\s/g, "").replace(/\./g, "").toLowerCase();
  return {
    day: fmt({ weekday: "short" }, startsAt).replace(".", ""),
    date: fmt({ month: "short", day: "numeric" }, startsAt).replace(".", ""),
    start: time(startsAt),
    end: time(endsAt),
  };
}

export function offerText(lang: Lang, f: OfferFields): string {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  const pay = f.payMax > f.payMin ? `$${money(f.payMin)}-${money(f.payMax)}` : `$${money(f.payMin)}`;
  return lang === "es"
    ? `Cercana: Nuevo turno de ${f.agency}: ${p.day} ${p.date}, ${p.start}-${p.end}, ${f.area} ${f.zip}, ${f.role}, ${pay}/h. Responda 1 para aceptar o 2 para rechazar. Responda STOP para cancelar.`
    : `Cercana: New shift from ${f.agency}: ${p.day} ${p.date}, ${p.start}-${p.end}, ${f.area} ${f.zip}, ${f.role}, ${pay}/hr. Reply 1 to accept or 2 to pass. Reply STOP to opt out.`;
}

/** The phone alert for a new offer. Like the text, it never holds the visit address. */
export function offerAlert(lang: Lang, f: OfferFields): { title: string; body: string } {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  const pay = f.payMax > f.payMin ? `$${money(f.payMin)}-${money(f.payMax)}` : `$${money(f.payMin)}`;
  return lang === "es"
    ? { title: `Nuevo turno de ${f.agency}`, body: `${p.day} ${p.date}, ${p.start}-${p.end} · ${f.area} · ${f.role} · ${pay}/h. Toque para aceptar o rechazar.` }
    : { title: `New shift from ${f.agency}`, body: `${p.day} ${p.date}, ${p.start}-${p.end} · ${f.area} · ${f.role} · ${pay}/hr. Tap to accept or pass.` };
}

type Short = { agency: string; startsAt: Date; endsAt: Date; timeZone: string };

export function wonText(lang: Lang, f: Short): string {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  return lang === "es"
    ? `Cercana: El turno del ${p.date} a las ${p.start} con ${f.agency} es suyo. La agencia le enviará los detalles de la visita directamente.`
    : `Cercana: You got the ${p.date} ${p.start} shift with ${f.agency}. They will send you the visit details directly.`;
}

export function filledText(lang: Lang, f: Short): string {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  return lang === "es"
    ? `Cercana: El turno del ${p.date} con ${f.agency} ya lo tomó otra persona. Le avisaremos del próximo.`
    : `Cercana: The ${p.date} shift with ${f.agency} was filled by another caregiver. We'll text you the next one.`;
}

export function goneText(lang: Lang, f: Short): string {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  return lang === "es"
    ? `Cercana: El turno del ${p.date} con ${f.agency} ya no está disponible. Le avisaremos del próximo.`
    : `Cercana: The ${p.date} shift with ${f.agency} is no longer available. We'll text you the next one.`;
}

export function passedText(lang: Lang, f: Short): string {
  const p = shiftParts(f.startsAt, f.endsAt, f.timeZone, lang);
  return lang === "es"
    ? `Cercana: Entendido, rechazó el turno del ${p.date} con ${f.agency}.`
    : `Cercana: Got it, you passed on the ${p.date} shift with ${f.agency}.`;
}

/**
 * A sign-in code by text. The last line is the WebOTP format, so phones offer to fill the code in
 * on the sign-in screen (and only on that site).
 */
export function loginCodeText(lang: Lang, code: string, siteHost: string): string {
  const line = lang === "es"
    ? `Cercana: Su código para entrar es ${code}. Vence en 10 minutos. No lo comparta.`
    : `Cercana: Your sign-in code is ${code}. It expires in 10 minutes. Don't share it.`;
  return `${line}\n\n@${siteHost.replace(/[:/].*$/, "")} #${code}`;
}

export function howToReplyText(lang: Lang): string {
  return lang === "es"
    ? "Cercana: Para aceptar el turno responda 1, para rechazarlo responda 2. Responda AYUDA para ayuda."
    : "Cercana: To accept the shift reply 1, or 2 to pass. Reply HELP for help.";
}

export function noOfferText(lang: Lang): string {
  return lang === "es"
    ? "Cercana: No encontramos una oferta abierta para este número. Responda AYUDA para ayuda."
    : "Cercana: We couldn't find an open shift offer for this number. Reply HELP for help.";
}

export function optInText(lang: Lang): string {
  return lang === "es"
    ? "Cercana: Se inscribió para recibir ofertas de turnos y avisos de su cuenta. La frecuencia varía. Pueden aplicarse tarifas de mensajes y datos. Responda AYUDA para ayuda, STOP para cancelar."
    : "Cercana: You're signed up for shift offers and account texts. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to opt out.";
}

export function optOutText(lang: Lang): string {
  return lang === "es"
    ? "Cercana: Canceló su inscripción y no recibirá más mensajes. Responda START para inscribirse de nuevo."
    : "Cercana: You're unsubscribed and will get no more texts. Reply START to sign up again.";
}

export function helpText(lang: Lang, supportEmail: string, siteHost: string): string {
  return lang === "es"
    ? `Cercana: Obtenga ayuda en ${supportEmail} o ${siteHost}/help. Responda STOP para cancelar.`
    : `Cercana: Get help at ${supportEmail} or ${siteHost}/help. Reply STOP to opt out.`;
}

/**
 * Twilio's X-Twilio-Signature: base64 HMAC-SHA1 of the full webhook URL followed by every
 * POST parameter name and value, sorted by name, keyed with the account's auth token.
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, k) => acc + k + params[k], url);
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf8")).digest("base64");
}

export function validTwilioSignature(authToken: string, url: string, params: Record<string, string>, signature: string | null): boolean {
  if (!signature) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** A TwiML response that sends one reply, or nothing. */
export function twiml(reply: string | null): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return reply
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${esc(reply)}</Message></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response/>`;
}
