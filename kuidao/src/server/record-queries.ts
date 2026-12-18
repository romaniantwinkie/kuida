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
