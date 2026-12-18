import "server-only";
import { sql } from "./db";
import { sendMail } from "./mail";
import { sendPush } from "./push";
import {
  CONSENT_WORDING, classifyInbound, filledText, goneText, helpText, howToReplyText, noOfferText, offerAlert, offerText,
  optInText, optOutText, passedText, wonText, type Lang,
} from "./sms-core";
import { logSms, sendSms, supportContact } from "./sms";

// ---------------------------------------------------------------- consent

/** Caregiver ticked the texting box on the web. Records the wording they saw and sends the confirmation. */
export async function optInFromWeb(userId: string, lang: Lang): Promise<{ ok: true } | { ok: false; reason: "no-mobile" }> {
  const [p] = await sql<{ mobileE164: string | null }[]>`select mobile_e164 from caregiver_profiles where user_id = ${userId}`;
  if (!p?.mobileE164) return { ok: false, reason: "no-mobile" };
  await sql.begin(async (tx) => {
    await tx`update caregiver_profiles set sms_status = 'opted_in', sms_lang = ${lang}, sms_opt_in_at = now() where user_id = ${userId}`;
    await tx`delete from sms_suppressions where phone = ${p.mobileE164}`;
    await tx`insert into sms_consent_events (phone, user_id, event, channel, wording) values (${p.mobileE164}, ${userId}, 'opt_in', 'web', ${CONSENT_WORDING[lang]})`;
  });
  await sendSms(p.mobileE164, optInText(lang));
  return { ok: true };
}

/** Caregiver turned texts off on the web. No confirmation text: they asked on screen. */
export async function optOutFromWeb(userId: string) {
  await sql.begin(async (tx) => {
    const [p] = await tx<{ mobileE164: string | null }[]>`
      update caregiver_profiles set sms_status = 'opted_out' where user_id = ${userId} returning mobile_e164`;
    if (p?.mobileE164) {
      await tx`insert into sms_consent_events (phone, user_id, event, channel, wording) values (${p.mobileE164}, ${userId}, 'opt_out', 'web', 'Turned off texts in profile')`;
    }
    // Offers the app also shows stay open; only the ones that went by text alone close.
    await tx`update shift_offers set status = 'closed' where caregiver_id = ${userId} and status in ('queued', 'sent')
             and not (channels && '{push,app}')`;
  });
}

// ---------------------------------------------------------------- sending offers

/** no-texts means the caregiver can't be reached: texts aren't on and the app has no alerts turned on either. */
export type OfferSkip = { caregiverId: string; reason: "not-connected" | "not-screened" | "no-texts" | "already-offered" | "send-failed" };

type ShiftRow = {
  id: string; number: number; status: string; startsAt: Date; endsAt: Date; area: string; zip: string; role: string;
  payMin: number; payMax: number; agency: string; timezone: string;
};

/**
 * Offers an open shift to the given caregivers, by text and by app alert, whichever each has on.
 * Only caregivers who are connected with this agency and marked screened by it get one.
 * Each caregiver gets one offer per shift. The app shows every open offer, alert or not.
 */
export async function sendOffers(agencyId: string, userId: string, shiftId: string, caregiverIds: string[]) {
  const [shift] = await sql<ShiftRow[]>`
    select s.id, s.number, s.status, s.starts_at, s.ends_at, s.area, s.zip, s.role, s.pay_min::float as pay_min, s.pay_max::float as pay_max,
           a.name as agency, a.timezone
    from shifts s join agencies a on a.id = s.agency_id
    where s.id = ${shiftId} and s.agency_id = ${agencyId}`;
  if (!shift) return { ok: false as const, error: "We couldn't find that shift." };
  if (!["open", "outreach"].includes(shift.status)) return { ok: false as const, error: "This shift is no longer open." };
  if (shift.startsAt.getTime() <= Date.now()) return { ok: false as const, error: "This shift has already started." };

  const ids = [...new Set(caregiverIds)];
  const rows = ids.length
    ? await sql<{ caregiverId: string; connected: boolean; screened: boolean; mobileE164: string | null; smsStatus: string; smsLang: Lang; suppressed: boolean; offered: boolean; push: boolean }[]>`
        select p.user_id as caregiver_id,
               coalesce(c.status = 'connected', false) as connected,
               c.screened_on is not null as screened,
               p.mobile_e164, p.sms_status, p.sms_lang,
               exists (select 1 from sms_suppressions x where x.phone = p.mobile_e164) as suppressed,
               exists (select 1 from shift_offers o where o.shift_id = ${shiftId} and o.caregiver_id = p.user_id
                       and o.status not in ('closed', 'failed')) as offered,
               exists (select 1 from push_subscriptions ps where ps.user_id = p.user_id) as push
        from caregiver_profiles p
        left join connections c on c.caregiver_id = p.user_id and c.agency_id = ${agencyId}
        where p.user_id in ${sql(ids)}`
    : [];

  const skipped: OfferSkip[] = ids.filter((id) => !rows.some((r) => r.caregiverId === id)).map((caregiverId) => ({ caregiverId, reason: "not-connected" }));
  const sent: string[] = [];
  for (const r of rows) {
    const texts = r.smsStatus === "opted_in" && Boolean(r.mobileE164) && !r.suppressed;
    const reason: OfferSkip["reason"] | null = !r.connected ? "not-connected"
      : !r.screened ? "not-screened"
      : r.offered ? "already-offered"
      : !texts && !r.push ? "no-texts"
      : null;
    if (reason) { skipped.push({ caregiverId: r.caregiverId, reason }); continue; }
    const [offer] = await sql<{ id: string }[]>`
      insert into shift_offers (shift_id, caregiver_id, lang, sent_by) values (${shiftId}, ${r.caregiverId}, ${r.smsLang}, ${userId})
      on conflict (shift_id, caregiver_id) do update set status = 'queued', lang = excluded.lang, sent_by = excluded.sent_by,
        sent_at = null, responded_at = null, created_at = now(), channels = '{}' 
      where shift_offers.status in ('closed', 'failed')
      returning id`;
    if (!offer) { skipped.push({ caregiverId: r.caregiverId, reason: "already-offered" }); continue; }
    const fields = { ...shift, timeZone: shift.timezone };
    const channels: string[] = [];
    let textFailed: "suppressed" | "failed" | null = null;
    if (texts) {
      const res = await sendSms(r.mobileE164!, offerText(r.smsLang, fields), { offerId: offer.id });
      if (res.ok) channels.push("sms");
      else textFailed = res.reason;
    }
    if (r.push) {
      const n = await sendPush(r.caregiverId, { ...offerAlert(r.smsLang, fields), url: `/c/offers/${offer.id}`, tag: `offer-${offer.id}` })
        .catch((e) => { console.error("[offers] push failed", e); return 0; });
      // Alert or not, someone with the app sees the offer the next time they open it.
      channels.push(n > 0 ? "push" : "app");
    }
    if (channels.length) {
      await sql`update shift_offers set status = 'sent', sent_at = now(), channels = ${channels} where id = ${offer.id}`;
      sent.push(r.caregiverId);
    } else {
      await sql`update shift_offers set status = 'failed' where id = ${offer.id}`;
      skipped.push({ caregiverId: r.caregiverId, reason: textFailed === "suppressed" && !r.push ? "no-texts" : "send-failed" });
    }
  }
  if (sent.length) await sql`update shifts set status = 'outreach', updated_at = now() where id = ${shiftId} and status = 'open'`;
  // Logged even when nothing went out, so the compliance log shows offers held back for missing screening.
  const reasons: Record<string, number> = {};
  for (const k of skipped) reasons[k.reason] = (reasons[k.reason] ?? 0) + 1;
  await sql`insert into audit_log (agency_id, user_id, action, detail)
            values (${agencyId}, ${userId}, 'shift.offers_sent', ${sql.json({ shift: shift.number, sent: sent.length, skipped: skipped.length, reasons })})`;
  return { ok: true as const, sent: sent.length, skipped };
}

/**
 * Closes offers still waiting when a shift is filled by hand, cancelled or reopened.
 * On reopen the earlier winner's offer closes too, so the shift can be offered and won again.
 */
export async function closeOpenOffers(shiftId: string, opts: { reopened?: boolean } = {}) {
  const states = opts.reopened ? ["queued", "sent", "accepted"] : ["queued", "sent"];
  await sql`update shift_offers set status = 'closed' where shift_id = ${shiftId} and status in ${sql(states)}`;
}

// ---------------------------------------------------------------- replies from caregivers

type Outcome =
  | { kind: "none" }
  | { kind: "won" | "filled" | "gone" | "passed"; lang: Lang; offerId: string; agency: string; startsAt: Date; endsAt: Date; timeZone: string;
      shiftNumber: number; agencyId: string; caregiverId: string };

/** Handles one inbound text and returns the reply to send back, or null for none. */
export async function handleInbound(from: string, body: string, sid: string | null): Promise<string | null> {
  await logSms("in", from, body.slice(0, 1600), { status: "received", sid });
  const profiles = await sql<{ userId: string; smsStatus: string; smsLang: Lang; firstName: string; lastName: string }[]>`
    select user_id, sms_status, sms_lang, first_name, last_name from caregiver_profiles where mobile_e164 = ${from}`;
  const ids = profiles.map((p) => p.userId);
  const msg = classifyInbound(body);
  const lang: Lang = msg.lang ?? profiles[0]?.smsLang ?? "en";
  const reply = async (text: string | null, offerId?: string) => {
    if (text) await logSms("out", from, text, { status: "twiml-reply", offerId });
    return text;
  };

  if (msg.kind === "stop") {
    await sql.begin(async (tx) => {
      await tx`insert into sms_suppressions (phone) values (${from}) on conflict do nothing`;
      await tx`insert into sms_consent_events (phone, user_id, event, channel, wording) values (${from}, ${ids[0] ?? null}, 'opt_out', 'sms', ${body.trim().slice(0, 40)})`;
      if (ids.length) {
        await tx`update caregiver_profiles set sms_status = 'opted_out' where user_id in ${tx(ids)}`;
        await tx`update shift_offers set status = 'closed' where caregiver_id in ${tx(ids)} and status in ('queued', 'sent')
                 and not (channels && '{push,app}')`;
      }
    });
    return reply(optOutText(lang));
  }

  if (msg.kind === "help") {
    const c = supportContact();
    return reply(helpText(lang, c.email, c.host));
  }

  if (msg.kind === "start") {
    if (!ids.length) {
      // Not a caregiver's number: lift the block so STOP can be undone, but there is nothing to sign up for.
      await sql`delete from sms_suppressions where phone = ${from}`;
      const c = supportContact();
      return reply(helpText(lang, c.email, c.host));
    }
    const alreadyIn = profiles.some((p) => p.smsStatus === "opted_in");
    if (alreadyIn && (await openOfferId(ids))) return reply(howToReplyText(lang)); // "YES" to an offer
    await sql.begin(async (tx) => {
      await tx`delete from sms_suppressions where phone = ${from}`;
      await tx`update caregiver_profiles set sms_status = 'opted_in', sms_opt_in_at = now() where user_id in ${tx(ids)}`;
      await tx`insert into sms_consent_events (phone, user_id, event, channel, wording) values (${from}, ${ids[0]}, 'opt_in', 'sms', ${body.trim().slice(0, 40)})`;
    });
    return reply(optInText(lang));
  }

  // From here on the sender must be a caregiver who gets texts.
  const active = profiles.filter((p) => p.smsStatus === "opted_in").map((p) => p.userId);
  if (!active.length) return reply(null);

  if (msg.kind === "other") return reply((await openOfferId(active)) ? howToReplyText(lang) : null);

  const out = msg.kind === "accept" ? await accept({ ids: active }, "text") : await decline({ ids: active });
  if (out.kind === "none") return reply(noOfferText(lang));
  const f = { agency: out.agency, startsAt: out.startsAt, endsAt: out.endsAt, timeZone: out.timeZone };
  if (out.kind === "won") {
    const p = profiles.find((x) => x.userId === out.caregiverId)!;
    await tellAgency(out.agencyId, out.shiftNumber, `${p.firstName} ${p.lastName.slice(0, 1)}.`, f).catch((e) => console.error("[offers] agency email failed", e));
  }
  const text = { won: wonText, filled: filledText, gone: goneText, passed: passedText }[out.kind](out.lang, f);
  return reply(text, out.offerId);
}

async function openOfferId(caregiverIds: string[]) {
  const [o] = await sql<{ id: string }[]>`
    select o.id from shift_offers o join shifts s on s.id = o.shift_id
    where o.caregiver_id in ${sql(caregiverIds)} and o.status = 'sent' and 'sms' = any(o.channels) and s.starts_at > now() limit 1`;
  return o?.id ?? null;
}

// A reply answers the newest offer this number was sent in the last week and hasn't answered yet.
// Locks are always taken shift first, then offers, so two replies to one shift queue up instead of deadlocking.
type Tx = typeof sql;
type OfferRow = { id: string; status: string; lang: Lang; caregiverId: string; shiftId: string };
type LockedShift = { id: string; number: number; status: string; startsAt: Date; endsAt: Date; agencyId: string; agency: string; timezone: string };

/** Which offer a reply answers: by text, the newest one sent by text; in the app, the one tapped. */
type Pick = { ids: string[] } | { offerId: string; caregiverId: string };

async function lockOffer(tx: Tx, pick: Pick): Promise<{ o: OfferRow; s: LockedShift } | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const [peek] = "ids" in pick
      ? await tx<OfferRow[]>`
          select o.id, o.shift_id from shift_offers o
          where o.caregiver_id in ${tx(pick.ids)} and o.status in ('sent', 'closed') and o.responded_at is null
            and o.sent_at > now() - interval '7 days' and 'sms' = any(o.channels)
          order by o.sent_at desc limit 1`
      : await tx<OfferRow[]>`
          select o.id, o.shift_id from shift_offers o
          where o.id = ${pick.offerId} and o.caregiver_id = ${pick.caregiverId} and o.status in ('sent', 'closed') and o.responded_at is null`;
    if (!peek) return null;
    const [s] = await tx<LockedShift[]>`
      select s.id, s.number, s.status, s.starts_at, s.ends_at, s.agency_id, a.name as agency, a.timezone
      from shifts s join agencies a on a.id = s.agency_id where s.id = ${peek.shiftId} for update of s`;
    const [o] = await tx<OfferRow[]>`
      select id, status, lang, caregiver_id, shift_id from shift_offers
      where id = ${peek.id} and status in ('sent', 'closed') and responded_at is null for update`;
    if (s && o) return { o, s };
    // Answered or changed while we waited for the lock: look again.
  }
  return null;
}

const retrying = async <T>(fn: () => Promise<T>): Promise<T> => {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      const code = (e as { code?: string }).code;
      if (i < 2 && (code === "40P01" || code === "40001")) continue; // deadlock or serialization failure: try again
      throw e;
    }
  }
};

/** First yes wins: the shift row is locked, so two replies at the same moment can't both win. */
async function accept(pick: Pick, via: "text" | "app"): Promise<Outcome> {
  return retrying(() => sql.begin(async (tx) => {
    const got = await lockOffer(tx as unknown as Tx, pick);
    if (!got) return { kind: "none" } as const;
    const { o, s } = got;
    const base = { lang: o.lang, offerId: o.id, agency: s.agency, startsAt: s.startsAt, endsAt: s.endsAt, timeZone: s.timezone, shiftNumber: s.number, agencyId: s.agencyId, caregiverId: o.caregiverId };
    const open = ["open", "outreach"].includes(s.status) && s.startsAt.getTime() > Date.now();
    if (o.status === "sent" && open) {
      await tx`update shifts set status = 'filled', filled_by = ${o.caregiverId}, filled_at = now(), filled_via = ${via}, updated_at = now() where id = ${s.id}`;
      await tx`update shift_offers set status = 'accepted', responded_at = now() where id = ${o.id}`;
      await tx`update shift_offers set status = 'closed' where shift_id = ${s.id} and id <> ${o.id} and status in ('queued', 'sent')`;
      await tx`insert into audit_log (agency_id, user_id, action, detail)
               values (${s.agencyId}, ${o.caregiverId}, 'shift.filled', ${tx.json({ shift: s.number, via })})`;
      return { kind: "won", ...base } as const;
    }
    await tx`update shift_offers set status = 'late', responded_at = now() where id = ${o.id}`;
    return { kind: s.status === "filled" ? "filled" : "gone", ...base } as const;
  }));
}

async function decline(pick: Pick): Promise<Outcome> {
  return retrying(() => sql.begin(async (tx) => {
    const got = await lockOffer(tx as unknown as Tx, pick);
    if (!got) return { kind: "none" } as const;
    const { o, s } = got;
    await tx`update shift_offers set status = case when status = 'sent' then 'declined' else status end, responded_at = now() where id = ${o.id}`;
    return { kind: "passed", lang: o.lang, offerId: o.id, agency: s.agency, startsAt: s.startsAt, endsAt: s.endsAt, timeZone: s.timezone, shiftNumber: s.number, agencyId: s.agencyId, caregiverId: o.caregiverId } as const;
  }));
}

async function tellAgency(agencyId: string, shiftNumber: number, caregiver: string, f: { startsAt: Date; endsAt: Date; timeZone: string }, via: "text" | "app" = "text") {
  const members = await sql<{ email: string }[]>`
    select u.email from agency_members m join users u on u.id = m.user_id where m.agency_id = ${agencyId}`;
  const when = new Intl.DateTimeFormat("en-US", { timeZone: f.timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(f.startsAt);
  const app = (process.env.APP_URL ?? "").replace(/\/+$/, "");
  for (const m of members) {
    const how = via === "app" ? "in the Cercana app" : "by text";
    await sendMail(m.email, `Shift #${shiftNumber} filled ${how}`,
      `${caregiver} accepted shift #${shiftNumber} (${when}) ${how}.\n\nSend them the visit details directly. The shift is marked filled in Cercana: ${app}/app`);
  }
}

// ---------------------------------------------------------------- the caregiver app

export type AppOffer = {
  id: string;
  status: "sent" | "accepted" | "declined" | "late" | "closed";
  /** True while tapping Accept can still win the shift. */
  open: boolean;
  agency: string;
  area: string;
  zip: string;
  role: string;
  payMin: number;
  payMax: number;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  shiftNumber: number;
  sentAt: Date | null;
  respondedAt: Date | null;
  /** Set when this caregiver won the shift: the agency sends the visit details directly. */
  won: boolean;
};

/**
 * The caregiver's offers for the app: open ones first, then the last two weeks of answered ones.
 * Never the visit address, which stays with the agency.
 */
export async function appOffers(caregiverId: string) {
  return sql<AppOffer[]>`
    select o.id,
           case when o.status = 'sent' and o.responded_at is null then 'sent' else o.status end as status,
           (o.status = 'sent' and o.responded_at is null and s.status in ('open', 'outreach') and s.starts_at > now()) as open,
           a.name as agency, s.area, s.zip, s.role, s.pay_min::float as pay_min, s.pay_max::float as pay_max,
           s.starts_at, s.ends_at, a.timezone as time_zone, s.number as shift_number, o.sent_at, o.responded_at,
           (o.status = 'accepted' and s.filled_by = ${caregiverId}) as won
    from shift_offers o
    join shifts s on s.id = o.shift_id
    join agencies a on a.id = s.agency_id
    where o.caregiver_id = ${caregiverId} and o.status in ('sent', 'accepted', 'declined', 'late', 'closed')
      and o.sent_at is not null
      and (o.status = 'sent' or coalesce(o.responded_at, o.sent_at) > now() - interval '14 days')
    order by (o.status = 'sent' and s.starts_at > now()) desc, s.starts_at asc
    limit 50`;
}

/** Accept or pass on one offer from the app. Same first-yes-wins lock as a text reply. */
export async function respondInApp(caregiverId: string, offerId: string, yes: boolean):
  Promise<{ ok: true; result: "won" | "filled" | "gone" | "passed" } | { ok: false; reason: "not-found" }> {
  const out = yes ? await accept({ offerId, caregiverId }, "app") : await decline({ offerId, caregiverId });
  if (out.kind === "none") return { ok: false, reason: "not-found" };
  if (out.kind === "won") {
    const [p] = await sql<{ firstName: string; lastName: string }[]>`select first_name, last_name from caregiver_profiles where user_id = ${caregiverId}`;
    const f = { agency: out.agency, startsAt: out.startsAt, endsAt: out.endsAt, timeZone: out.timeZone };
    await tellAgency(out.agencyId, out.shiftNumber, `${p.firstName} ${p.lastName.slice(0, 1)}.`, f, "app").catch((e) => console.error("[offers] agency email failed", e));
  }
  return { ok: true, result: out.kind };
}
