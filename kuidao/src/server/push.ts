import "server-only";
import { sql } from "./db";
import { encryptPayload, pushBody, vapidAuthorization, type PushMessage, type Vapid } from "./push-core";

// VAPID keys come from the env file (make them with `node scripts/admin.mjs vapid`).
// Without them, alerts are logged instead of sent, the same way texts and email work locally.
const VAPID: Vapid | null =
  process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ? {
        publicKey: process.env.VAPID_PUBLIC_KEY,
        privateKey: process.env.VAPID_PRIVATE_KEY,
        subject: process.env.VAPID_SUBJECT ?? `mailto:${process.env.SUPPORT_EMAIL ?? "support@cercana.ai"}`,
      }
    : null;

export const PUSH_LIVE = Boolean(VAPID);
export const VAPID_PUBLIC_KEY = VAPID?.publicKey ?? null;

/** True when this user has at least one phone or browser that accepts alerts. */
export async function hasPush(userId: string): Promise<boolean> {
  const [r] = await sql`select 1 from push_subscriptions where user_id = ${userId} limit 1`;
  return Boolean(r);
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

/**
 * Sends one alert to every device this user turned alerts on for. Returns how many took it.
 * A device the push service says is gone (404 or 410) is removed; one that keeps failing is too.
 */
export async function sendPush(userId: string, m: PushMessage): Promise<number> {
  const subs = await sql<Sub[]>`select id, endpoint, p256dh, auth from push_subscriptions where user_id = ${userId}`;
  if (!subs.length) return 0;
  const body = pushBody(m);
  let delivered = 0;
  for (const s of subs) {
    if (!VAPID) {
      console.log(`[push] (not sent, no VAPID keys) to ${new URL(s.endpoint).host}: ${m.title} · ${m.body}`);
      delivered++;
      continue;
    }
    try {
      const res = await fetch(s.endpoint, {
        method: "POST",
        headers: {
          Authorization: vapidAuthorization(s.endpoint, VAPID),
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: "3600",
          Urgency: "high",
          ...(m.tag ? { Topic: m.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) } : {}),
        },
        body: encryptPayload(body, { p256dh: s.p256dh, auth: s.auth }),
      });
      if (res.ok) {
        delivered++;
        await sql`update push_subscriptions set last_ok_at = now(), failures = 0 where id = ${s.id}`;
      } else if (res.status === 404 || res.status === 410) {
        await sql`delete from push_subscriptions where id = ${s.id}`;
      } else {
        await fail(s.id, `${res.status} ${await res.text().catch(() => "")}`.slice(0, 200));
      }
    } catch (e) {
      await fail(s.id, (e as Error).message);
    }
  }
  return delivered;
}

async function fail(id: string, why: string) {
  console.error(`[push] send failed: ${why}`);
  await sql`delete from push_subscriptions where id = ${id} and failures >= 9`;
  await sql`update push_subscriptions set failures = failures + 1 where id = ${id}`;
}
