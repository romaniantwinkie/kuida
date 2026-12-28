import "server-only";
import { sql } from "./db";

export type Side = "agency" | "caregiver";
export type MessageThread = {
  id: string; // the other side: a caregiver's id for an agency, an agency's id for a caregiver
  name: string;
  photo: string | null;
  hasProfile: boolean; // the agency can open this caregiver's profile
  canSend: boolean;
  timezone: string;
  lastBody: string | null;
  lastSender: Side | null;
  lastAt: Date | null;
  unread: number;
};
export type ThreadMessage = { id: string; sender: Side; body: string; at: Date };

/** Longest history shown in one conversation. */
const HISTORY = 200;

/** Everyone this side is connected with, latest conversation first. Pending and declined requests are never listed. */
export async function messageThreads(side: Side, ownId: string) {
  const agency = side === "agency";
  return sql<MessageThread[]>`
    select ${agency ? sql`p.user_id` : sql`a.id`} as id,
      ${agency ? sql`p.first_name || ' ' || left(p.last_name, 1) || '.'` : sql`a.name`} as name,
      ${agency ? sql`p.photo` : sql`null`} as photo,
      ${agency ? sql`p.visible` : sql`false`} as has_profile,
      a.status = 'approved' as can_send, a.timezone,
      l.body as last_body, l.sender as last_sender, l.created_at as last_at,
      (select count(*)::int from messages m where m.agency_id = c.agency_id and m.caregiver_id = c.caregiver_id
         and m.sender <> ${side} and m.read_at is null) as unread
    from connections c
      join agencies a on a.id = c.agency_id
      join caregiver_profiles p on p.user_id = c.caregiver_id
      left join lateral (select body, sender, created_at from messages m
        where m.agency_id = c.agency_id and m.caregiver_id = c.caregiver_id order by m.id desc limit 1) l on true
    where c.status = 'connected' and ${agency ? sql`c.agency_id` : sql`c.caregiver_id`} = ${ownId}
    order by l.created_at desc nulls last, name`;
}

/** The latest messages of one conversation, oldest first. Empty unless the two are connected. */
export async function threadMessages(agencyId: string, caregiverId: string) {
  const rows = await sql<ThreadMessage[]>`
    select m.id::text as id, m.sender, m.body, m.created_at as at
    from messages m join connections c on c.agency_id = m.agency_id and c.caregiver_id = m.caregiver_id
    where m.agency_id = ${agencyId} and m.caregiver_id = ${caregiverId} and c.status = 'connected'
    order by m.id desc limit ${HISTORY}`;
  return [...rows].reverse();
}

/** Unread messages for the console's menu. */
export async function unreadForAgency(agencyId: string) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from messages m join connections c on c.agency_id = m.agency_id and c.caregiver_id = m.caregiver_id
    where m.agency_id = ${agencyId} and m.sender = 'caregiver' and m.read_at is null and c.status = 'connected'`;
  return r.n;
}
