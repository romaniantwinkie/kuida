"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { sql } from "../db";
import { sendMail } from "../mail";
import type { Result } from "./auth";

const Check = z.object({
  agencyId: z.string().uuid(),
  outcome: z.enum(["verified", "not_found", "mismatch", "expired", "revoked"]),
  licenseNumber: z.string().trim().min(3).max(40),
  licenseType: z.string().trim().max(80).optional(),
  licensedName: z.string().trim().max(160).optional(),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500).optional(),
});

/**
 * Records what the state's licensing site shows for an office. Verified approves it;
 * expired or revoked suspends it; not found or mismatched keeps it pending (or suspends an approved one).
 */
export async function recordLicenseCheck(input: z.input<typeof Check>): Promise<Result & { status?: string }> {
  const s = await requireAdmin();
  const p = Check.safeParse(input);
  if (!p.success) return { ok: false, field: String(p.error.issues[0]?.path[0] ?? ""), error: "Check the highlighted field." };
  const d = p.data;
  if (d.outcome === "verified" && !d.expiresOn) return { ok: false, field: "expiresOn", error: "Enter the expiry date the state shows." };
  const [before] = await sql<{ status: string }[]>`select status from agencies where id = ${d.agencyId}`;
  if (!before) return { ok: false, error: "We couldn't find that office." };
  const [r] = await sql<{ status: string }[]>`
    select record_license_check(${d.agencyId}, ${d.outcome}, ${d.licenseNumber}, ${d.licenseType ?? null}, ${d.licensedName ?? null},
      ${d.expiresOn ?? null}, ${d.source ?? null}, ${d.note ?? null}, ${s.user.id}, ${s.user.email}) as status`;
  if (r.status !== before.status) await tellOwners(d.agencyId, r.status).catch((e) => console.error("[admin] owner email failed", e));
  revalidatePath("/", "layout");
  return { ok: true, status: r.status };
}

async function tellOwners(agencyId: string, status: string) {
  const owners = await sql<{ email: string; name: string }[]>`
    select u.email, a.name from agency_members m join users u on u.id = m.user_id join agencies a on a.id = m.agency_id
    where m.agency_id = ${agencyId} and m.role = 'owner'`;
  const app = (process.env.APP_URL ?? "").replace(/\/+$/, "");
  for (const o of owners) {
    if (status === "approved") {
      await sendMail(o.email, `${o.name} is verified on Cercana`, `We checked your license with the state, and your office is verified.\n\nYou can now connect with caregivers and send shift offers: ${app}/app`);
    } else if (status === "suspended") {
      await sendMail(o.email, `${o.name}: license check needs attention`, `We couldn't confirm your license with the state, so connecting and sending offers are paused for now.\n\nReply to this email and we'll sort it out with you.`);
    }
  }
}

export type AgencyToCheck = {
  id: string; name: string; status: string; agencyType: string; licenseState: string | null; licenseNumber: string;
  licenseExpiresOn: string | null; statusReason: string | null; owner: string; createdAt: Date; lastCheckedAt: Date | null;
};

/** Offices waiting for a check first, then licenses expiring within 60 days. */
export async function agenciesToCheck(): Promise<AgencyToCheck[]> {
  await requireAdmin();
  return sql<AgencyToCheck[]>`
    select a.id, a.name, a.status, a.agency_type, a.license_state, a.license_number,
           to_char(a.license_expires_on, 'YYYY-MM-DD') as license_expires_on, a.status_reason, u.email as owner, a.created_at, a.last_checked_at
    from agencies a
    join agency_members m on m.agency_id = a.id and m.role = 'owner' join users u on u.id = m.user_id
    where a.status <> 'approved' or a.license_expires_on is null or a.license_expires_on < current_date + 60
    order by a.status = 'pending' desc, a.license_expires_on nulls first, a.created_at`;
}

export type AdminOverview = {
  totals: { agencies: number; approved: number; pending: number; suspended: number; caregivers: number; textsOn: number; foundingTaken: number; offersLast7: number; filledByTextLast7: number };
  agencies: {
    id: string; name: string; status: string; statusReason: string | null; plan: string; billingStatus: string; foundingNumber: number | null;
    trialEndsAt: Date | null; owner: string; members: number; caregivers: number; openShifts: number; licenseExpiresOn: string | null; lastCheckedAt: Date | null; createdAt: Date;
  }[];
};

/** Everything the admin home shows: counts, and every agency with its license, billing and activity. */
export async function adminOverview(): Promise<AdminOverview> {
  await requireAdmin();
  const [totals] = await sql<AdminOverview["totals"][]>`
    select (select count(*)::int from agencies) as agencies,
           (select count(*)::int from agencies where status = 'approved') as approved,
           (select count(*)::int from agencies where status = 'pending') as pending,
           (select count(*)::int from agencies where status = 'suspended') as suspended,
           (select count(*)::int from caregiver_profiles) as caregivers,
           (select count(*)::int from caregiver_profiles where sms_status = 'opted_in') as texts_on,
           (select count(*)::int from agencies where founding_number is not null) as founding_taken,
           (select count(*)::int from shift_offers where sent_at > now() - interval '7 days') as offers_last7,
           (select count(*)::int from shifts where filled_via = 'text' and filled_at > now() - interval '7 days') as filled_by_text_last7`;
  const agencies = await sql<AdminOverview["agencies"]>`
    select a.id, a.name, a.status, a.status_reason, a.plan, a.billing_status, a.founding_number, a.trial_ends_at,
           (select u.email from agency_members m join users u on u.id = m.user_id where m.agency_id = a.id and m.role = 'owner' limit 1) as owner,
           (select count(*)::int from agency_members m where m.agency_id = a.id) as members,
           (select count(*)::int from connections c where c.agency_id = a.id and c.status = 'connected') as caregivers,
           (select count(*)::int from shifts s where s.agency_id = a.id and s.status in ('open', 'outreach') and s.starts_at > now()) as open_shifts,
           to_char(a.license_expires_on, 'YYYY-MM-DD') as license_expires_on, a.last_checked_at, a.created_at
    from agencies a
    order by a.status = 'pending' desc, a.created_at desc`;
  return { totals, agencies };
}

/** One agency's license check history, newest first. */
export async function licenseHistory(agencyId: string) {
  await requireAdmin();
  return sql<{ outcome: string; licenseNumber: string | null; licenseType: string | null; expiresOn: string | null; source: string; note: string | null; checkedByLabel: string | null; checkedAt: Date }[]>`
    select outcome, license_number, license_type, to_char(expires_on, 'YYYY-MM-DD') as expires_on, source, note, checked_by_label, checked_at
    from license_checks where agency_id = ${agencyId} order by checked_at desc`;
}
