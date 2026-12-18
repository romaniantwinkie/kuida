// Pure helpers for billing. No database or network, so tests can import them.
import { createHmac, timingSafeEqual } from "node:crypto";

export type BillingStatus = "none" | "trialing" | "active" | "past_due" | "canceled";
export const FOUNDING_TRIAL_DAYS = 180;

/** Stripe's subscription status → ours. */
export function mapStripeStatus(s: string): BillingStatus {
  switch (s) {
    case "trialing": return "trialing";
    case "active": return "active";
    case "past_due":
    case "unpaid":
    case "paused": return "past_due";
    case "canceled":
    case "incomplete_expired": return "canceled";
    default: return "none"; // incomplete: checkout not finished
  }
}

/**
 * Checks a Stripe-Signature header ("t=…,v1=…[,v1=…]") against the raw body.
 * Stripe signs `${t}.${body}` with HMAC-SHA256 using the endpoint's signing secret.
 */
export function validStripeSignature(header: string | null, body: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000), toleranceSeconds = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("=", 2) as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length) return false;
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"));
  return sigs.some((s) => {
    const b = Buffer.from(s);
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}

/** Form-encodes nested params the way Stripe's API expects: a[b][0][c]=… */
export function stripeForm(params: Record<string, unknown>): string {
  const out: string[] = [];
  const walk = (prefix: string, v: unknown) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => walk(`${prefix}[${i}]`, x));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(prefix ? `${prefix}[${k}]` : k, x);
    else out.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(v))}`);
  };
  walk("", params);
  return out.join("&");
}

type StripeSub = {
  status: string;
  trial_end?: number | null;
  cancel_at_period_end?: boolean;
  current_period_end?: number | null;
  items?: { data?: { current_period_end?: number | null; price?: { id?: string } }[] };
  metadata?: Record<string, string>;
};

/** The fields we keep from a Stripe subscription. Newer API versions moved the period end onto the item. */
export function subscriptionFields(sub: StripeSub) {
  const item = sub.items?.data?.[0];
  const periodEnd = sub.current_period_end ?? item?.current_period_end ?? null;
  return {
    status: mapStripeStatus(sub.status),
    trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    priceId: item?.price?.id ?? null,
    agencyId: sub.metadata?.agency_id ?? null,
  };
}
