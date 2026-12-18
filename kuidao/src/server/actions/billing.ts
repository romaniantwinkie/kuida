"use server";

import { z } from "zod";
import { requireAgency } from "../auth";
import { billingPortalUrl, billingState, setDemoCancel, startSubscription, type BillingState } from "../billing";
import type { Result } from "./auth";

/** The signed-in agency's plan, status and founding offer, for the billing card in settings. */
export async function getBilling(): Promise<BillingState> {
  const s = await requireAgency();
  return billingState(s.agency.id);
}

/** Owners only. Returns the URL to send the browser to next (Stripe Checkout, or settings in demo mode). */
export async function subscribe(input: { plan: "search" | "pro" }): Promise<Result & { url?: string }> {
  const s = await requireAgency();
  if (s.agency.role !== "owner") return { ok: false, error: "Only the agency owner can change the plan." };
  const p = z.object({ plan: z.enum(["search", "pro"]) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Pick a plan." };
  const r = await startSubscription(s.agency.id, s.user.id, p.data.plan);
  return r.ok ? { ok: true, url: r.url } : { ok: false, error: r.error };
}

/** Owners only. Stripe's billing portal when live; in demo mode, null (use setCancel instead). */
export async function manageBilling(): Promise<Result & { url?: string | null }> {
  const s = await requireAgency();
  if (s.agency.role !== "owner") return { ok: false, error: "Only the agency owner can manage billing." };
  return { ok: true, url: await billingPortalUrl(s.agency.id) };
}

/** Demo mode: cancel at period end, or undo it. */
export async function setCancel(input: { cancel: boolean }): Promise<Result> {
  const s = await requireAgency();
  if (s.agency.role !== "owner") return { ok: false, error: "Only the agency owner can manage billing." };
  const r = await setDemoCancel(s.agency.id, s.user.id, Boolean(input.cancel));
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
