import "server-only";
import { sql } from "./db";

/** Read-only queries for the office's Today checklist and its Record page. Nothing here writes. */

export type SetupProgress = { verified: boolean; shifts: number; connected: number; screened: number; offersSent: number };

export async function setupProgress(agencyId: string): Promise<SetupProgress> {
  const [r] = await sql<{ verified: boolean; shifts: number; connected: number; screened: number; offersSent: number }[]>`
    select (select status = 'approved' from agencies where id = ${agencyId}) as verified,
           (select count(*)::int from shifts where agency_id = ${agencyId}) as shifts,
           (select count(*)::int from connections where agency_id = ${agencyId} and status = 'connected') as connected,
           (select count(*)::int from connections where agency_id = ${agencyId} and status = 'connected' and screened_on is not null) as screened,
           (select count(*)::int from shift_offers o join shifts s on s.id = o.shift_id where s.agency_id = ${agencyId} and o.sent_at is not null) as offers_sent`;
  return { ...r, verified: Boolean(r.verified) };
}

export type RecordRow = { id: string; at: Date; action: string; detail: Record<string, unknown>; who: string | null; caregiver: string | null };

/**
 * The office's own log, newest first. Only the office's own staff are named in "who"; a caregiver
 * (for example the one who replied 1) shows as first name and last initial, never by email.
 */
export async function agencyRecord(agencyId: string, limit = 200): Promise<RecordRow[]> {
  return sql<RecordRow[]>`
    select l.id::text, l.at, l.action, l.detail,
           case when m.user_id is not null then coalesce(u.name, u.email) end as who,
           case when p.user_id is not null then p.first_name || ' ' || left(p.last_name, 1) || '.' end as caregiver
    from audit_log l
    left join users u on u.id = l.user_id
    left join agency_members m on m.agency_id = l.agency_id and m.user_id = l.user_id
    left join caregiver_profiles p on p.user_id::text = coalesce(l.detail->>'caregiver', case when m.user_id is null then l.user_id::text end)
    where l.agency_id = ${agencyId}
    order by l.at desc, l.id desc
    limit ${limit}`;
}

export type MyOffer = {
  id: string;
  status: "queued" | "sent" | "accepted" | "declined" | "late" | "closed" | "failed";
  agency: string;
  area: string;
  zip: string;
  role: string;
  payMin: string;
  payMax: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  sentAt: Date | null;
};

/** The shift offers a caregiver got in the last 14 days, for the caregiver app. Area and ZIP only, never a client address. */
export async function myOffers(caregiverId: string): Promise<MyOffer[]> {
  return sql<MyOffer[]>`
    select o.id, o.status, a.name as agency, s.area, s.zip, s.role, s.pay_min::text, s.pay_max::text, s.starts_at, s.ends_at,
           a.timezone as time_zone, o.sent_at
    from shift_offers o
    join shifts s on s.id = o.shift_id
    join agencies a on a.id = s.agency_id
    where o.caregiver_id = ${caregiverId} and o.status <> 'queued' and coalesce(o.sent_at, o.created_at) > now() - interval '14 days'
    order by s.starts_at desc
    limit 20`;
}
