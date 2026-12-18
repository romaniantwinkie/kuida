import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { LIVE, sql } from "./db";
import { codeEmail, sendMail } from "./mail";
import { loginCodeText } from "./sms-core";
import { sendSms, supportContact } from "./sms";

const COOKIE = "cercana_session";
const SESSION_DAYS = 30;
// Caregivers mostly use their own phone, so they stay signed in longer, and each visit pushes the end out.
const CAREGIVER_SESSION_DAYS = 180;
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export type Session = {
  user: { id: string; email: string; name: string | null; kind: "agency" | "caregiver" | "admin" };
  agency: { id: string; name: string; status: "pending" | "approved" | "suspended"; statusReason: string | null; role: "owner" | "scheduler"; timezone: string } | null;
};

/** Sends a 6-digit login code. Returns false when the email has asked too often. */
export async function sendLoginCode(email: string, es = false): Promise<boolean> {
  const code = await newCode(email, "email");
  if (!code) return false;
  const m = codeEmail(code, es);
  await sendMail(email, m.subject, m.text);
  return true;
}

/**
 * Texts a 6-digit login code to a caregiver's mobile. The code belongs to the account's email,
 * so the same check signs them in. Returns "none" when the number isn't on exactly one caregiver
 * account (the caller gives the same answer either way), and "limit" when it has asked too often.
 */
export async function sendPhoneCode(phone: string, es = false): Promise<"sent" | "none" | "limit" | "blocked"> {
  const accounts = await sql<{ email: string; smsLang: "en" | "es" }[]>`
    select u.email, p.sms_lang from caregiver_profiles p join users u on u.id = p.user_id where p.mobile_e164 = ${phone}`;
  if (accounts.length !== 1) return "none";
  const code = await newCode(accounts[0].email, "sms");
  if (!code) return "limit";
  const lang = es ? "es" : accounts[0].smsLang;
  const res = await sendSms(phone, loginCodeText(lang, code, supportContact().host), { logBody: "Cercana: sign-in code (hidden)" });
  return res.ok ? "sent" : "blocked";
}

/** The account email a mobile number signs in to, when it belongs to exactly one caregiver. */
export async function emailForPhone(phone: string): Promise<string | null> {
  const rows = await sql<{ email: string }[]>`
    select u.email from caregiver_profiles p join users u on u.id = p.user_id where p.mobile_e164 = ${phone}`;
  return rows.length === 1 ? rows[0].email : null;
}

async function newCode(email: string, channel: "email" | "sms"): Promise<string | null> {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from login_codes where email = ${email} and created_at > now() - interval '1 hour'`;
  if (n >= MAX_CODES_PER_HOUR) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql`update login_codes set used_at = now() where email = ${email} and used_at is null`;
  await sql`insert into login_codes (email, code_hash, expires_at, channel) values (${email}, ${sha(code)}, now() + ${`${CODE_MINUTES} minutes`}::interval, ${channel})`;
  return code;
}

/** Checks a code. On success, creates the session cookie and returns the user id. */
export async function verifyLoginCode(email: string, code: string, client: "web" | "app" = "web"): Promise<{ ok: true; userId: string } | { ok: false; reason: "wrong" | "expired" | "no-account" }> {
  const [row] = await sql<{ id: string; codeHash: string; attempts: number; expired: boolean }[]>`
    select id, code_hash, attempts, expires_at < now() as expired from login_codes
    where email = ${email} and used_at is null order by created_at desc limit 1`;
  if (!row || row.expired || row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "expired" };
  const a = Buffer.from(row.codeHash), b = Buffer.from(sha(code.trim()));
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await sql`update login_codes set attempts = attempts + 1 where id = ${row.id}`;
    return { ok: false, reason: "wrong" };
  }
  await sql`update login_codes set used_at = now() where id = ${row.id}`;
  const [user] = await sql<{ id: string; kind: string }[]>`update users set last_login_at = now() where email = ${email} returning id, kind`;
  if (!user) return { ok: false, reason: "no-account" };
  await startSession(user.id, user.kind === "caregiver" ? CAREGIVER_SESSION_DAYS : SESSION_DAYS, client);
  return { ok: true, userId: user.id };
}

async function startSession(userId: string, days: number, client: "web" | "app") {
  const token = randomBytes(32).toString("base64url");
  await sql`insert into sessions (id, user_id, expires_at, client) values (${sha(token)}, ${userId}, now() + ${`${days} days`}::interval, ${client})`;
  await setCookie(token, days);
}

async function setCookie(token: string, days: number) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: days * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`delete from sessions where id = ${sha(token)}`;
  jar.delete(COOKIE);
}

/** The signed-in user for this request, or null. Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE)?.value; // also marks the page as dynamic
  if (!LIVE || !token) return null;
  const [u] = await sql<(Session["user"] & { renew: boolean })[]>`
    select u.id, u.email, u.name, u.kind,
           (u.kind = 'caregiver' and s.expires_at < now() + ${`${CAREGIVER_SESSION_DAYS / 2} days`}::interval) as renew
    from sessions s join users u on u.id = s.user_id
    where s.id = ${sha(token)} and s.expires_at > now()`;
  if (!u) return null;
  if (u.renew) {
    // A caregiver who keeps using the app stays signed in. Cookies can only be set in actions and
    // route handlers, not while a page renders, so the session moves only when the cookie did.
    const moved = await setCookie(token, CAREGIVER_SESSION_DAYS).then(() => true, () => false);
    if (moved) await sql`update sessions set expires_at = now() + ${`${CAREGIVER_SESSION_DAYS} days`}::interval where id = ${sha(token)}`;
  }
  delete (u as { renew?: boolean }).renew;
  let agency: Session["agency"] = null;
  if (u.kind === "agency") {
    const [a] = await sql<NonNullable<Session["agency"]>[]>`
      select a.id, a.name, a.status, a.status_reason, m.role, a.timezone from agency_members m join agencies a on a.id = m.agency_id
      where m.user_id = ${u.id} order by m.created_at limit 1`;
    agency = a ?? null;
  }
  return { user: u, agency };
});

export async function requireAgency() {
  const s = await getSession();
  if (!s?.agency) redirect("/sign-in");
  return s as Session & { agency: NonNullable<Session["agency"]> };
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.user.kind !== "admin") redirect("/sign-in");
  return s;
}

export async function requireCaregiver() {
  const s = await getSession();
  if (!s || s.user.kind !== "caregiver") redirect("/caregivers/sign-in");
  return s;
}
