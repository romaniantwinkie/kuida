import "server-only";
import { FOUNDING_OFFER, PLANS, type Plan } from "@/lib/product";
import { audit, sql } from "./db";
import { sendMail } from "./mail";
import { FOUNDING_TRIAL_DAYS, stripeForm, subscriptionFields, type BillingStatus } from "./billing-core";

/**
 * Agency billing. With STRIPE_SECRET_KEY set, sign-up for a plan goes through Stripe Checkout and
 * Stripe's webhooks keep the status current. Without it (demo and local development), choosing a
 * plan starts the subscription straight away with no card, so every screen can be tried.
 */
export const BILLING_LIVE = Boolean(process.env.STRIPE_SECRET_KEY);

/** Plans that can be bought online. Network is quoted by hand. */
export type PaidPlan = Exclude<Plan["id"], "network">;
const PRICE_ENV: Record<PaidPlan, string> = { search: "STRIPE_PRICE_SEARCH", pro: "STRIPE_PRICE_PRO" };
const priceFor = (plan: PaidPlan) => process.env[PRICE_ENV[plan]] ?? "";
const planForPrice = (priceId: string | null): Plan["id"] | null =>
  (Object.keys(PRICE_ENV) as PaidPlan[]).find((p) => priceId && priceFor(p) === priceId) ?? null;

export type BillingState = {
  plan: Plan["id"];
  status: BillingStatus;
  foundingNumber: number | null;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** True when Stripe is connected; false in demo mode. */
  live: boolean;
  /** Founding spots still open, for the offer line. */
  foundingLeft: number;
  /** Whether this agency would get the founding offer if it subscribed now. */
  foundingEligible: boolean;
};

export async function foundingLeft(): Promise<number> {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from agencies where founding_number is not null`;
  return Math.max(0, FOUNDING_OFFER.agencies - r.n);
}

export async function billingState(agencyId: string): Promise<BillingState> {
  const [a] = await sql<{ plan: Plan["id"]; billingStatus: BillingStatus; foundingNumber: number | null; trialEndsAt: Date | null; currentPeriodEnd: Date | null; cancelAtPeriodEnd: boolean }[]>`
    select plan, billing_status, founding_number, trial_ends_at, current_period_end, cancel_at_period_end from agencies where id = ${agencyId}`;
  const left = await foundingLeft();
  return {
    plan: a.plan,
    status: a.billingStatus,
    foundingNumber: a.foundingNumber,
    trialEndsAt: a.trialEndsAt,
    currentPeriodEnd: a.currentPeriodEnd,
    cancelAtPeriodEnd: a.cancelAtPeriodEnd,
    live: BILLING_LIVE,
    foundingLeft: left,
    foundingEligible: a.foundingNumber != null || left > 0,
  };
}

async function stripe<T>(path: string, params: Record<string, unknown>): Promise<T> {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
    body: stripeForm(params),
  });
  const j = (await r.json()) as T & { error?: { message?: string } };
  if (!r.ok) throw new Error(`Stripe ${path}: ${j.error?.message ?? r.status}`);
  return j;
}

const appUrl = (p: string) => `${(process.env.APP_URL ?? "http://localhost:3001").replace(/\/$/, "")}${p}`;

/**
 * Starts a subscription for the agency. Returns where to send the owner next:
 * Stripe Checkout when live, or straight back to settings in demo mode.
 */
export async function startSubscription(agencyId: string, userId: string, plan: PaidPlan): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const [a] = await sql<{ name: string; billingStatus: BillingStatus; stripeCustomerId: string | null; email: string }[]>`
    select a.name, a.billing_status, a.stripe_customer_id, u.email from agencies a join users u on u.id = ${userId} where a.id = ${agencyId}`;
  if (!a) return { ok: false, error: "We couldn't find your agency." };
  if (a.billingStatus === "trialing" || a.billingStatus === "active" || a.billingStatus === "past_due") {
    return { ok: false, error: "Your agency already has a subscription. Change it from billing settings." };
  }
  const [{ n: founding }] = await sql<{ n: number | null }[]>`select claim_founding_spot(${agencyId}) as n`;
  const trialDays = founding ? FOUNDING_TRIAL_DAYS : 0;

  if (!BILLING_LIVE) {
    const now = Date.now();
    const trialEnds = trialDays ? new Date(now + trialDays * 86_400_000) : null;
    const periodEnd = trialEnds ?? new Date(now + 30 * 86_400_000);
    await sql`
      update agencies set plan = ${plan}, billing_status = ${trialDays ? "trialing" : "active"}, trial_ends_at = ${trialEnds},
             current_period_end = ${periodEnd}, cancel_at_period_end = false
      where id = ${agencyId}`;
    await sql`insert into billing_events (id, agency_id, type, summary) values (${`demo-${crypto.randomUUID()}`}, ${agencyId}, 'demo.subscription_started', ${sql.json({ plan, founding })})`;
    await audit("billing.subscribed", { plan, founding, demo: true }, { agencyId, userId });
    return { ok: true, url: "/app/settings?billing=started" };
  }

  const price = priceFor(plan);
  if (!price) return { ok: false, error: "That plan isn't for sale online yet. Email us and we'll set it up." };
  let customer = a.stripeCustomerId;
  if (!customer) {
    const c = await stripe<{ id: string }>("customers", { email: a.email, name: a.name, metadata: { agency_id: agencyId } });
    customer = c.id;
    await sql`update agencies set stripe_customer_id = ${customer} where id = ${agencyId}`;
  }
  const session = await stripe<{ url: string }>("checkout/sessions", {
    mode: "subscription",
    customer,
    client_reference_id: agencyId,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: { agency_id: agencyId }, ...(trialDays ? { trial_period_days: trialDays } : {}) },
    success_url: appUrl("/app/settings?billing=started"),
    cancel_url: appUrl("/app/settings?billing=cancelled"),
  });
  await audit("billing.checkout_started", { plan, founding }, { agencyId, userId });
  return { ok: true, url: session.url };
}

/** Where the owner manages card, invoices and cancellation. Demo mode has no portal. */
export async function billingPortalUrl(agencyId: string): Promise<string | null> {
  if (!BILLING_LIVE) return null;
  const [a] = await sql<{ stripeCustomerId: string | null }[]>`select stripe_customer_id from agencies where id = ${agencyId}`;
  if (!a?.stripeCustomerId) return null;
  const s = await stripe<{ url: string }>("billing_portal/sessions", { customer: a.stripeCustomerId, return_url: appUrl("/app/settings") });
  return s.url;
}

/** Demo mode only: cancel at the end of the period, or undo that. Live mode uses the Stripe portal. */
export async function setDemoCancel(agencyId: string, userId: string, cancel: boolean) {
  if (BILLING_LIVE) return { ok: false as const, error: "Manage your subscription from the billing portal." };
  await sql`update agencies set cancel_at_period_end = ${cancel} where id = ${agencyId} and billing_status in ('trialing', 'active')`;
  await audit(cancel ? "billing.cancel_requested" : "billing.cancel_undone", { demo: true }, { agencyId, userId });
  return { ok: true as const };
}

type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

/** Applies one verified webhook event. Safe to call twice with the same event. */
export async function applyStripeEvent(e: StripeEvent): Promise<void> {
  const o = e.data.object as Record<string, unknown>;
  const agencyFrom = async (): Promise<string | null> => {
    const meta = (o.metadata as Record<string, string> | undefined)?.agency_id ?? (o.client_reference_id as string | undefined);
    if (meta) return meta;
    const customer = o.customer as string | undefined;
    if (!customer) return null;
    const [a] = await sql<{ id: string }[]>`select id from agencies where stripe_customer_id = ${customer}`;
    return a?.id ?? null;
  };
  const agencyId = await agencyFrom();
  const inserted = await sql`insert into billing_events (id, agency_id, type, summary) values (${e.id}, ${agencyId}, ${e.type}, ${sql.json({ object: String(o.id ?? "") })})
                             on conflict (id) do nothing returning id`;
  if (!inserted.length || !agencyId) return;

  if (e.type === "checkout.session.completed") {
    await sql`update agencies set stripe_customer_id = coalesce(stripe_customer_id, ${(o.customer as string) ?? null}),
                                  stripe_subscription_id = ${(o.subscription as string) ?? null} where id = ${agencyId}`;
  } else if (e.type.startsWith("customer.subscription.")) {
    const f = subscriptionFields(o as Parameters<typeof subscriptionFields>[0]);
    const status: BillingStatus = e.type === "customer.subscription.deleted" ? "canceled" : f.status;
    const plan = planForPrice(f.priceId);
    await sql`
      update agencies set billing_status = ${status}, trial_ends_at = ${f.trialEndsAt}, current_period_end = ${f.currentPeriodEnd},
             cancel_at_period_end = ${f.cancelAtPeriodEnd}, stripe_subscription_id = ${String(o.id)}
             ${plan ? sql`, plan = ${plan}` : sql``}
      where id = ${agencyId}`;
    await audit("billing.status", { status, plan }, { agencyId });
  } else if (e.type === "invoice.payment_failed") {
    await audit("billing.payment_failed", {}, { agencyId });
    const owners = await sql<{ email: string }[]>`
      select u.email from agency_members m join users u on u.id = m.user_id where m.agency_id = ${agencyId} and m.role = 'owner'`;
    for (const w of owners) {
      await sendMail(w.email, "Cercana: your card payment didn't go through",
        `We couldn't charge the card on file for your Cercana subscription. Update it in Settings > Billing to keep your account active.\n\n${appUrl("/app/settings")}\n\n— Cercana`);
    }
  }
}

export const PLAN_NAMES = Object.fromEntries(PLANS.map((p) => [p.id, p.name])) as Record<Plan["id"], string>;
