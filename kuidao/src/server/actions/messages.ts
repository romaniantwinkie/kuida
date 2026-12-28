"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, requireAgency, requireCaregiver } from "../auth";
import { audit, sql } from "../db";
import { sendMail } from "../mail";
import type { Side } from "../message-queries";
import type { Result } from "./auth";

const Id = z.string().uuid();
const Body = z.string().trim().min(1).max(2000);
const T = (es: boolean, en: string, sp: string) => (es ? sp : en);

type Pair = { side: Side; agencyId: string; caregiverId: string; userId: string };

/** The signed-in side comes from the session; only the other side's id comes from the browser. */
async function pairWith(otherId: string): Promise<Pair> {
  if ((await getSession())?.user.kind === "caregiver") {
    const s = await requireCaregiver();
    return { side: "caregiver", agencyId: otherId, caregiverId: s.user.id, userId: s.user.id };
  }
  const s = await requireAgency();
  return { side: "agency", agencyId: s.agency.id, caregiverId: otherId, userId: s.user.id };
}

const refresh = (side: Side) => revalidatePath(side === "agency" ? "/app" : "/c", "layout");

/** Sends a message to the other side of a connection. Refused unless they are connected and the agency is verified. */
export async function sendMessage(otherId: string, text: string, es = false): Promise<Result> {
  const id = Id.safeParse(otherId);
  const refused = T(es, "You can only message agencies you're connected with, once their license is verified.", "Solo puedes escribir a agencias con las que conectaste y con licencia verificada.");
  if (!id.success) return { ok: false, error: refused };
  const body = Body.safeParse(text);
  if (!body.success) {
    return String(text).trim()
      ? { ok: false, error: T(es, "Keep it under 2,000 characters.", "Escribe menos de 2,000 caracteres.") }
      : { ok: false, error: T(es, "Type a message first.", "Primero escribe un mensaje.") };
  }
  const p = await pairWith(id.data);
  // The connection is checked by the insert itself, so it can't change in between.
  const [sent] = await sql<{ waiting: boolean }[]>`
    with allowed as (
      select c.agency_id, c.caregiver_id from connections c join agencies a on a.id = c.agency_id
      where c.agency_id = ${p.agencyId} and c.caregiver_id = ${p.caregiverId} and c.status = 'connected' and a.status = 'approved'
    ), added as (
      insert into messages (agency_id, caregiver_id, sender, user_id, body)
      select agency_id, caregiver_id, ${p.side}, ${p.userId}, ${body.data} from allowed returning id
    )
    select exists (select 1 from messages m where m.agency_id = ${p.agencyId} and m.caregiver_id = ${p.caregiverId}
      and m.sender = ${p.side} and m.read_at is null) as waiting from added`;
  if (!sent) return { ok: false, error: p.side === "agency" ? "You can message a caregiver once they accept your request to connect and your license is verified." : refused };
  await audit("message.sent", { caregiver: p.caregiverId, from: p.side }, { agencyId: p.agencyId, userId: p.userId });
  // One email per unread conversation, not one per message.
  if (!sent.waiting) await notify(p).catch((e) => console.error("[messages] email failed", e));
  refresh(p.side);
  return { ok: true };
}

/** Marks the other side's messages as read, up to the last one shown on screen. */
export async function markRead(otherId: string, lastId: string): Promise<void> {
  if (!Id.safeParse(otherId).success || !/^\d{1,18}$/.test(lastId)) return;
  const p = await pairWith(otherId);
  const rows = await sql`
    update messages m set read_at = now() from connections c
    where c.agency_id = m.agency_id and c.caregiver_id = m.caregiver_id and c.status = 'connected'
      and m.agency_id = ${p.agencyId} and m.caregiver_id = ${p.caregiverId}
      and m.sender <> ${p.side} and m.read_at is null and m.id <= ${lastId}
    returning m.id`;
  if (rows.length) refresh(p.side);
}

/** Tells the other side there is something to read. The message text stays in Cercana. */
async function notify(p: Pair) {
  const url = process.env.APP_URL ?? "";
  const [n] = await sql<{ agency: string; first: string; caregiver: string; email: string }[]>`
    select a.name as agency, c.first_name as first, c.first_name || ' ' || left(c.last_name, 1) || '.' as caregiver, u.email
    from agencies a, caregiver_profiles c join users u on u.id = c.user_id
    where a.id = ${p.agencyId} and c.user_id = ${p.caregiverId}`;
  if (p.side === "agency") {
    const link = `${url}/c/messages?with=${p.agencyId}`;
    await sendMail(
      n.email,
      `New message from ${n.agency} · Mensaje nuevo de ${n.agency}`,
      `Hi ${n.first},\n\n${n.agency} sent you a message on Cercana. Read and reply: ${link}\n\nHola ${n.first}: ${n.agency} te escribió en Cercana. Lee y responde: ${link}\n\nYour phone number stays private. · Tu número sigue privado.\n— Cercana`,
    );
    return;
  }
  const team = await sql<{ email: string }[]>`select u.email from agency_members m join users u on u.id = m.user_id where m.agency_id = ${p.agencyId}`;
  for (const m of team) {
    await sendMail(m.email, `New message from ${n.caregiver} on Cercana`, `${n.caregiver} sent your office a message.\nRead and reply: ${url}/app/messages?with=${p.caregiverId}\n\n— Cercana`);
  }
}
