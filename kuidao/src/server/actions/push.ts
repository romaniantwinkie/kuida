"use server";

import { z } from "zod";
import { getSession } from "../auth";
import { sql } from "../db";
import { validSubscription } from "../push-core";
import { PUSH_LIVE, VAPID_PUBLIC_KEY, sendPush } from "../push";

/** What the app needs before it asks the phone for permission. live is false when keys aren't set (alerts are only logged). */
export async function pushConfig() {
  return { publicKey: VAPID_PUBLIC_KEY, live: PUSH_LIVE };
}

const Sub = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

/**
 * Saves this device's subscription (the JSON from PushSubscription.toJSON()).
 * A device moves to whoever is signed in on it now, so a shared phone never alerts the last person.
 */
export async function savePushSubscription(input: { subscription: unknown; userAgent?: string }) {
  const s = await getSession();
  if (!s) return { ok: false as const, error: "Sign in to turn on alerts." };
  const p = Sub.safeParse(input.subscription);
  if (!p.success || !validSubscription(p.data.endpoint, p.data.keys)) return { ok: false as const, error: "This browser sent an alert setup we can't use. Try again." };
  await sql`
    insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    values (${s.user.id}, ${p.data.endpoint}, ${p.data.keys.p256dh}, ${p.data.keys.auth}, ${input.userAgent?.slice(0, 200) ?? null})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      user_agent = excluded.user_agent, failures = 0`;
  return { ok: true as const };
}

/** Turns alerts off for this device. Called when the person turns them off or signs out. */
export async function removePushSubscription(input: { endpoint: string }) {
  const s = await getSession();
  if (!s) return { ok: true as const };
  await sql`delete from push_subscriptions where endpoint = ${input.endpoint} and user_id = ${s.user.id}`;
  return { ok: true as const };
}

/** Whether this person has alerts on anywhere, for the settings toggle. */
export async function pushState() {
  const s = await getSession();
  if (!s) return { devices: 0 };
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from push_subscriptions where user_id = ${s.user.id}`;
  return { devices: n };
}

/** The "Send me a test alert" button. */
export async function sendTestPush() {
  const s = await getSession();
  if (!s) return { ok: false as const, error: "Sign in first." };
  const n = await sendPush(s.user.id, { title: "Cercana alerts are on", body: "You'll get shift offers here.", url: s.user.kind === "caregiver" ? "/c" : "/app", tag: "test" });
  return n ? { ok: true as const } : { ok: false as const, error: "Alerts aren't on for this device yet." };
}
