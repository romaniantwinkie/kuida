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
