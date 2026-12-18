import "server-only";
import { sql } from "./db";

export type ShiftOfferRow = {
  caregiverId: string;
  /** How the offer reached them: sms, push (an app alert) or app (shown in the app without an alert). */
  channels: string[];
  name: string; // first name and last initial; never a phone number
  status: "queued" | "sent" | "accepted" | "declined" | "late" | "closed" | "failed";
  sentAt: Date | null;
  respondedAt: Date | null;
};

/** Who a shift was offered to and what they answered, for the agency's shift view. */
export async function shiftOffers(agencyId: string, shiftId: string) {
  return sql<ShiftOfferRow[]>`
    select o.caregiver_id, o.channels, p.first_name || ' ' || left(p.last_name, 1) || '.' as name, o.status, o.sent_at, o.responded_at
    from shift_offers o
    join shifts s on s.id = o.shift_id and s.agency_id = ${agencyId}
    join caregiver_profiles p on p.user_id = o.caregiver_id
    where o.shift_id = ${shiftId}
    order by o.status = 'accepted' desc, o.responded_at desc nulls last, o.sent_at`;
}

/** textsOn: texts are on. appOn: the Cercana app has alerts on. A caregiver with either can get an offer. */
export type OfferableCaregiver = { caregiverId: string; name: string; role: string; screenedOn: string | null; textsOn: boolean; appOn: boolean };

/** This office's connected caregivers, with whether each can get an offer by text or app alert. */
export async function offerableCaregivers(agencyId: string) {
  return sql<OfferableCaregiver[]>`
    select p.user_id as caregiver_id, p.first_name || ' ' || left(p.last_name, 1) || '.' as name, p.role,
           to_char(c.screened_on, 'YYYY-MM-DD') as screened_on,
           (p.sms_status = 'opted_in' and p.mobile_e164 is not null
             and not exists (select 1 from sms_suppressions x where x.phone = p.mobile_e164)) as texts_on,
           exists (select 1 from push_subscriptions ps where ps.user_id = p.user_id) as app_on
    from connections c join caregiver_profiles p on p.user_id = c.caregiver_id
    where c.agency_id = ${agencyId} and c.status = 'connected'
    order by p.first_name, p.last_name`;
}

/** The caregiver's own texting state, for their profile screen. */
export async function textingState(userId: string) {
  const [r] = await sql<{ status: "none" | "opted_in" | "opted_out"; hasMobile: boolean; lang: "en" | "es" }[]>`
    select sms_status as status, mobile_e164 is not null as has_mobile, sms_lang as lang from caregiver_profiles where user_id = ${userId}`;
  return r ?? null;
}
