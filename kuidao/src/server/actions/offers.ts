"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAgency } from "../auth";
import { audit, sql } from "../db";
import { sendOffers, type OfferSkip } from "../offers";
import type { Result } from "./auth";

const Send = z.object({ shiftId: z.string().uuid(), caregiverIds: z.array(z.string().uuid()).min(1).max(50) });

/** Texts an open shift to up to 50 caregivers. The first to reply 1 gets it. */
export async function sendShiftOffers(input: z.input<typeof Send>): Promise<Result & { sent?: number; skipped?: OfferSkip[] }> {
  const s = await requireAgency();
  if (s.agency.status !== "approved") return { ok: false, error: "Your office can send shift offers once your license is verified." };
  const p = Send.safeParse(input);
  if (!p.success) return { ok: false, error: "Pick at least one caregiver." };
  const r = await sendOffers(s.agency.id, s.user.id, p.data.shiftId, p.data.caregiverIds);
  if (!r.ok) return r;
  revalidatePath("/app", "layout");
  if (!r.sent) return { ok: false, error: "None of these caregivers can get a text offer right now.", sent: 0, skipped: r.skipped };
  return { ok: true, sent: r.sent, skipped: r.skipped };
}

const Screen = z.object({
  caregiverId: z.string().uuid(),
  /** The day the office confirmed the caregiver is eligible in the state Clearinghouse, or null to clear it. */
  screenedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Records that this office checked the caregiver's Clearinghouse eligibility. Only the date is kept. */
export async function setScreened(input: z.input<typeof Screen>): Promise<Result> {
  const s = await requireAgency();
  const p = Screen.safeParse(input);
  if (!p.success) return { ok: false, field: "screenedOn", error: "Enter the date you checked, like 2026-12-18." };
  const { caregiverId, screenedOn } = p.data;
  if (screenedOn && new Date(`${screenedOn}T12:00:00Z`).getTime() > Date.now() + 86_400_000) {
    return { ok: false, field: "screenedOn", error: "The date you checked can't be in the future." };
  }
  const rows = await sql`
    update connections set screened_on = ${screenedOn}, screened_by = ${screenedOn ? s.user.id : null}
    where agency_id = ${s.agency.id} and caregiver_id = ${caregiverId} and status = 'connected' returning 1`;
  if (!rows.length) return { ok: false, error: "Connect with this caregiver first." };
  await audit(screenedOn ? "caregiver.screened" : "caregiver.screening_cleared", { caregiver: caregiverId, on: screenedOn }, { agencyId: s.agency.id, userId: s.user.id });
  revalidatePath("/app", "layout");
  return { ok: true };
}
