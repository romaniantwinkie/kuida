// Fills a database with made-up demo data so every screen has something to show:
// agencies in each license state, caregivers with and without texting, connections,
// screened caregivers, shifts in each status, text offers and their simulated texts.
//
// Every name, number and email here is invented. Emails use the reserved .example
// domain and phone numbers the 555-01xx range, so nothing can reach a real person.
//
//   DATABASE_URL=... node scripts/seed-demo.mjs          adds the demo data (once)
//   DATABASE_URL=... node scripts/seed-demo.mjs --reset  removes it and adds it again
//   DATABASE_URL=... node scripts/seed-demo.mjs --remove removes it only
//
// Sign in as a demo account with: node scripts/admin.mjs code <email>
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "1") {
  console.error("Refusing to seed demo data with NODE_ENV=production. Set ALLOW_DEMO_SEED=1 to override.");
  process.exit(1);
}
const args = new Set(process.argv.slice(2));
const sql = postgres(url, { max: 1, onnotice: () => {}, transform: postgres.camel });

const DEMO = "%.example";

async function remove(tx) {
  const ags = await tx`select a.id from agencies a where a.license_number like 'DEMO-%'`;
  const ids = ags.map((r) => r.id);
  if (ids.length) {
    await tx`delete from sms_messages where offer_id in (select o.id from shift_offers o join shifts s on s.id = o.shift_id where s.agency_id in ${tx(ids)})`;
    await tx`delete from billing_events where agency_id in ${tx(ids)}`;
    await tx`delete from agencies where id in ${tx(ids)}`;
  }
  const users = await tx`select id from users where email like ${DEMO}`;
  const uids = users.map((r) => r.id);
  if (uids.length) {
    await tx`delete from sms_consent_events where user_id in ${tx(uids)}`;
    await tx`delete from sms_messages where phone in (select mobile_e164 from caregiver_profiles where user_id in ${tx(uids)})`;
    await tx`delete from users where id in ${tx(uids)}`;
  }
  await tx`delete from sms_suppressions where phone like '+1305555%'`;
  await tx`delete from login_codes where email like ${DEMO}`;
  return { agencies: ids.length, users: uids.length };
}

const [{ n: existing }] = await sql`select count(*)::int as n from users where email like ${DEMO}`;
if (args.has("--remove")) {
  const r = await sql.begin(remove);
  console.log(`Removed ${r.agencies} demo agencies and ${r.users} demo users.`);
  await sql.end();
  process.exit(0);
}
if (existing && !args.has("--reset")) {
  console.log("Demo data is already there. Run with --reset to replace it.");
  await sql.end();
  process.exit(0);
}

// ZIP centres around Miami, rounded like the app rounds them.
const ZIP = {
  "33135": { city: "Miami, FL", area: "Little Havana", lat: 25.77, lng: -80.23 },
  "33145": { city: "Miami, FL", area: "Shenandoah", lat: 25.75, lng: -80.23 },
  "33142": { city: "Miami, FL", area: "Allapattah", lat: 25.81, lng: -80.24 },
  "33156": { city: "Pinecrest, FL", area: "Pinecrest", lat: 25.67, lng: -80.3 },
  "33186": { city: "Miami, FL", area: "Kendall", lat: 25.66, lng: -80.41 },
  "33161": { city: "North Miami, FL", area: "North Miami", lat: 25.89, lng: -80.18 },
  "33130": { city: "Miami, FL", area: "Brickell", lat: 25.77, lng: -80.2 },
};

const AGENCIES = [
  {
    key: "mangrove", name: "Mangrove Lane Home Care", type: "Home care (non-medical) agency", license: "DEMO-0001",
    zip: "33135", plan: "pro", billing: "trialing", owner: "rosa@mangrove-lane.example", ownerName: "Rosa Quintero",
    scheduler: "dev@mangrove-lane.example", schedulerName: "Devon Price",
    check: { outcome: "verified", type: "Homemaker and companion", name: "Mangrove Lane Home Care LLC", expires: 400 },
  },
  {
    key: "brisa", name: "Brisa Sur Nurse Registry", type: "Nurse registry", license: "DEMO-0002",
    zip: "33156", plan: "network", owner: "ana@brisa-sur.example", ownerName: "Ana Belén Ortiz",
    check: null, // waiting for its first license check
  },
  {
    key: "bluewater", name: "Bluewater Pines Home Health", type: "Home health agency", license: "DEMO-0003",
    zip: "33161", plan: "search", owner: "marc@bluewater-pines.example", ownerName: "Marc Toussaint",
    check: { outcome: "expired", type: "Home health agency", name: "Bluewater Pines Home Health Inc", expires: -20, note: "License shows expired on the state lookup." },
  },
];

// mobile: null = no number; sms: none | opted_in | opted_out
const CAREGIVERS = [
  { first: "Yanelis", last: "Ferrer", role: "HHA", zip: "33135", langs: ["Spanish", "English"], mobile: "3055550101", sms: "opted_in", lang: "es", connect: "mangrove", screened: 40 },
  { first: "Jean-Robert", last: "Pierre", role: "CNA", zip: "33161", langs: ["Haitian Creole", "English"], mobile: "3055550102", sms: "opted_in", lang: "en", connect: "mangrove", screened: 12 },
  { first: "Marisol", last: "Acosta", role: "Companion", zip: "33145", langs: ["Spanish"], mobile: "3055550103", sms: "opted_in", lang: "es", connect: "mangrove", screened: 5 },
  { first: "Tiana", last: "Brooks", role: "HHA", zip: "33142", langs: ["English"], mobile: "3055550104", sms: "opted_in", lang: "en", connect: "mangrove", screened: 90 },
  { first: "Lucía", last: "Herrera", role: "LPN", zip: "33130", langs: ["Spanish", "English", "Portuguese"], mobile: "3055550105", sms: "none", lang: "es", connect: "mangrove", screened: 30 },
  { first: "Owen", last: "McAllister", role: "Companion", zip: "33186", langs: ["English"], mobile: "3055550106", sms: "opted_out", lang: "en", connect: "mangrove", screened: 60 },
  { first: "Fabiola", last: "Desir", role: "HHA", zip: "33161", langs: ["Haitian Creole", "English"], mobile: "3055550107", sms: "opted_in", lang: "en", connect: "mangrove", screened: null },
  { first: "Camila", last: "Rojas", role: "CNA", zip: "33156", langs: ["Spanish", "English"], mobile: "3055550108", sms: "opted_in", lang: "es", connect: "brisa", screened: 10 },
  { first: "Beatriz", last: "Lima", role: "HHA", zip: "33186", langs: ["Portuguese", "Spanish"], mobile: null, sms: "none", lang: "es", connect: "brisa", screened: null },
  { first: "Andre", last: "Coleman", role: "CNA", zip: "33142", langs: ["English"], mobile: "3055550110", sms: "opted_in", lang: "en", connect: null, screened: null },
];

const CONSENT = {
  en: "Text me shift offers and account alerts from Cercana. Message frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.",
  es: "Envíenme ofertas de turnos y avisos de cuenta de Cercana por mensaje de texto. La frecuencia varía. Pueden aplicar tarifas de mensajes y datos. Responda STOP para cancelar, HELP para ayuda.",
};

const DAY = 24 * 60 * 60 * 1000;
const at = (days, hourLocal) => {
  // A time `days` from today at `hourLocal` in Miami (UTC-5 in winter, close enough for demo data).
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(hourLocal + 5, 0, 0, 0);
  return d;
};
const point = (tx, zip) => tx`st_makepoint(${ZIP[zip].lng}, ${ZIP[zip].lat})::geography`;
const ymd = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

await sql.begin(async (tx) => {
  if (existing) await remove(tx);

  await tx`insert into users (email, name, kind) values ('admin@cercana-demo.example', 'Demo Admin', 'admin')`;

  const agency = {};
  for (const a of AGENCIES) {
    const z = ZIP[a.zip];
    const [ag] = await tx`
      insert into agencies (name, agency_type, license_number, license_state, zip, city, timezone, location, plan)
      values (${a.name}, ${a.type}, ${a.license}, 'FL', ${a.zip}, ${z.city.split(",")[0]}, 'America/New_York', ${point(tx, a.zip)}, ${a.plan})
      returning id`;
    agency[a.key] = { id: ag.id, ...a };
    const [o] = await tx`insert into users (email, name, kind) values (${a.owner}, ${a.ownerName}, 'agency') returning id`;
    agency[a.key].ownerId = o.id;
    await tx`insert into agency_members (agency_id, user_id, role) values (${ag.id}, ${o.id}, 'owner')`;
    await tx`insert into audit_log (agency_id, user_id, action, detail) values (${ag.id}, ${o.id}, 'agency.created', ${tx.json({ name: a.name, license: a.license, demo: true })})`;
    if (a.scheduler) {
      const [s] = await tx`insert into users (email, name, kind) values (${a.scheduler}, ${a.schedulerName}, 'agency') returning id`;
      agency[a.key].schedulerId = s.id;
      await tx`insert into agency_members (agency_id, user_id, role, invited_by) values (${ag.id}, ${s.id}, 'scheduler', ${o.id})`;
    }
    if (a.billing) {
      // Founding agency on a six-month free trial, as if it subscribed 40 days ago.
      await tx`select claim_founding_spot(${ag.id})`;
      await tx`update agencies set billing_status = ${a.billing}, trial_ends_at = ${new Date(Date.now() + 140 * DAY)},
                 current_period_end = ${new Date(Date.now() + 140 * DAY)} where id = ${ag.id}`;
      await tx`insert into billing_events (id, agency_id, type, summary) values (${`demo-seed-${a.key}`}, ${ag.id}, 'demo.subscription_started', ${tx.json({ plan: a.plan, founding: true })})`;
    }
    if (a.check) {
      const c = a.check;
      await tx`select record_license_check(${ag.id}, ${c.outcome}, ${a.license}, ${c.type}, ${c.name},
                 ${ymd(c.expires)}::date, 'FloridaHealthFinder', ${c.note ?? null}, null, 'demo-seed')`;
    }
  }

  const cg = {};
  for (const c of CAREGIVERS) {
    const z = ZIP[c.zip];
    const slug = (x) => x.normalize("NFD").toLowerCase().replace(/[^a-z]/g, ""); // Lucía -> lucia
    const email = `${slug(c.first)}.${slug(c.last)}@caregiver.example`;
    const [u] = await tx`insert into users (email, name, kind) values (${email}, ${`${c.first} ${c.last}`}, 'caregiver') returning id`;
    const e164 = c.mobile ? `+1${c.mobile}` : null;
    await tx`
      insert into caregiver_profiles (user_id, first_name, last_name, mobile, mobile_e164, sms_lang, sms_status, sms_opt_in_at, zip, city, location, role, languages, days, slots, bio)
      values (${u.id}, ${c.first}, ${c.last}, ${c.mobile}, ${e164}, ${c.lang}, ${c.sms}, ${c.sms === "none" ? null : new Date(Date.now() - 30 * DAY)},
              ${c.zip}, ${z.city}, ${point(tx, c.zip)}, ${c.role}, ${c.langs}, ${[0, 1, 2, 3, 4]}, ${["am", "pm"]},
              ${`Demo profile. ${c.role} based near ${z.area}.`})`;
    if (c.sms !== "none") {
      await tx`insert into sms_consent_events (phone, user_id, event, channel, wording, created_at)
               values (${e164}, ${u.id}, 'opt_in', 'web', ${CONSENT[c.lang]}, ${new Date(Date.now() - 30 * DAY)})`;
    }
    if (c.sms === "opted_out") {
      await tx`insert into sms_consent_events (phone, user_id, event, channel, wording, created_at)
               values (${e164}, ${u.id}, 'opt_out', 'sms', 'STOP', ${new Date(Date.now() - 3 * DAY)})`;
      await tx`insert into sms_suppressions (phone) values (${e164}) on conflict do nothing`;
    }
    if (c.connect && c.screened != null) {
      const a = agency[c.connect];
      await tx`insert into audit_log (agency_id, user_id, action, detail, at)
               values (${a.id}, ${a.ownerId}, 'caregiver.screened', ${tx.json({ caregiver: u.id, on: ymd(-c.screened) })}, ${new Date(Date.now() - c.screened * DAY)})`;
    }
    if (c.connect) {
      const a = agency[c.connect];
      await tx`insert into connections (agency_id, caregiver_id, status, requested_by, created_at, responded_at, screened_on, screened_by)
               values (${a.id}, ${u.id}, 'connected', ${a.ownerId}, ${new Date(Date.now() - 45 * DAY)}, ${new Date(Date.now() - 44 * DAY)},
                       ${c.screened == null ? null : ymd(-c.screened)}::date, ${c.screened == null ? null : a.ownerId})`;
    }
    cg[`${c.first} ${c.last}`] = { id: u.id, e164, lang: c.lang };
  }
  // One caregiver asked to connect and is waiting on the agency.
  await tx`insert into connections (agency_id, caregiver_id, status, created_at)
           values (${agency.mangrove.id}, ${cg["Andre Coleman"].id}, 'requested', ${new Date(Date.now() - 1 * DAY)})`;

  // Shifts for Mangrove Lane in each state the console shows.
  const m = agency.mangrove;
  const shift = async (s) => {
    const z = ZIP[s.zip];
    const [r] = await tx`
      insert into shifts (agency_id, area, zip, location, starts_at, ends_at, role, language, language_required, skills, pay_min, pay_max, status, created_by,
                          filled_by, filled_at, filled_via)
      values (${m.id}, ${z.area}, ${s.zip}, ${point(tx, s.zip)}, ${s.starts}, ${s.ends}, ${s.role}, ${s.language ?? null}, ${Boolean(s.language)},
              ${s.skills ?? []}, ${s.pay[0]}, ${s.pay[1]}, ${s.status}, ${m.schedulerId},
              ${s.filledBy ? cg[s.filledBy].id : null}, ${s.filledBy ? new Date(Date.now() - 2 * 60 * 60 * 1000) : null}, ${s.filledVia ?? null})
      returning id, number`;
    return { ...r, ...s };
  };
  const offer = async (shiftId, name, status, minutesAgo, answeredAgo, channels = ["sms"]) => {
    const c = cg[name];
    const [o] = await tx`
      insert into shift_offers (shift_id, caregiver_id, status, lang, sent_by, sent_at, responded_at, created_at, channels)
      values (${shiftId}, ${c.id}, ${status}, ${c.lang}, ${m.schedulerId}, ${new Date(Date.now() - minutesAgo * 60000)},
              ${answeredAgo == null ? null : new Date(Date.now() - answeredAgo * 60000)}, ${new Date(Date.now() - minutesAgo * 60000)}, ${channels})
      returning id`;
    return { ...c, id: o.id };
  };
  // Same wording as offerText() in src/server/sms-core.ts.
  const offerBody = (lang, s) => {
    const loc = lang === "es" ? "es-US" : "en-US";
    const fmt = (o, d) => new Intl.DateTimeFormat(loc, { timeZone: "America/New_York", ...o }).format(d);
    const time = (d) => fmt({ hour: "numeric", minute: "2-digit", hour12: true }, d).replace(/\s/g, "").replace(/\./g, "").toLowerCase();
    const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
    const day = fmt({ weekday: "short" }, s.starts).replace(".", "");
    const date = fmt({ month: "short", day: "numeric" }, s.starts).replace(".", "");
    const pay = s.pay[1] > s.pay[0] ? `$${money(s.pay[0])}-${money(s.pay[1])}` : `$${money(s.pay[0])}`;
    const where = `${ZIP[s.zip].area} ${s.zip}`;
    return lang === "es"
      ? `Cercana: Nuevo turno de ${m.name}: ${day} ${date}, ${time(s.starts)}-${time(s.ends)}, ${where}, ${s.role}, ${pay}/h. Responda 1 para aceptar o 2 para rechazar. Responda STOP para cancelar.`
      : `Cercana: New shift from ${m.name}: ${day} ${date}, ${time(s.starts)}-${time(s.ends)}, ${where}, ${s.role}, ${pay}/hr. Reply 1 to accept or 2 to pass. Reply STOP to opt out.`;
  };
  const text = (dir, phone, body, offerId, minutesAgo) =>
    tx`insert into sms_messages (direction, phone, body, offer_id, status, created_at, updated_at)
       values (${dir}, ${phone}, ${body}, ${offerId}, ${dir === "out" ? "simulated" : "received"}, ${new Date(Date.now() - minutesAgo * 60000)}, ${new Date(Date.now() - minutesAgo * 60000)})`;

  // 1. Filled by text two hours ago: one yes, one late yes, one no.
  const s1 = await shift({ zip: "33135", starts: at(2, 7), ends: at(2, 15), role: "HHA", language: "Spanish", pay: [18, 20.5],
                           status: "filled", filledBy: "Yanelis Ferrer", filledVia: "text", skills: ["Mobility support"] });
  const o1 = await offer(s1.id, "Yanelis Ferrer", "accepted", 130, 120);
  const o2 = await offer(s1.id, "Marisol Acosta", "late", 130, 110);
  const o3 = await offer(s1.id, "Tiana Brooks", "declined", 130, 125);
  await text("out", o1.e164, offerBody(o1.lang, s1), o1.id, 130);
  await text("in", o1.e164, "1", o1.id, 120);
  await text("out", o2.e164, offerBody(o2.lang, s1), o2.id, 130);
  await text("in", o2.e164, "1", o2.id, 110);
  await text("out", o3.e164, offerBody(o3.lang, s1), o3.id, 130);
  await text("in", o3.e164, "2", o3.id, 125);

  // 2. Offers out now, waiting on replies.
  const s2 = await shift({ zip: "33161", starts: at(3, 19), ends: at(4, 7), role: "CNA", language: "Haitian Creole", pay: [19, 22],
                           status: "outreach", skills: ["Hoyer lift"] });
  const o4 = await offer(s2.id, "Jean-Robert Pierre", "sent", 25, null);
  const o5 = await offer(s2.id, "Tiana Brooks", "declined", 25, 15);
  await text("out", o4.e164, offerBody(o4.lang, s2), o4.id, 25);
  await text("out", o5.e164, offerBody(o5.lang, s2), o5.id, 25);
  // Marisol got this one as an app alert, not a text: it waits in her app's Offers tab.
  await offer(s2.id, "Marisol Acosta", "sent", 25, null, ["push"]);
  await text("in", o5.e164, "2", o5.id, 15);

  // 3. Open, no offers yet: the one to try sending offers on.
  await shift({ zip: "33145", starts: at(5, 9), ends: at(5, 13), role: "Companion", pay: [15, 17], status: "open", skills: ["Companionship", "Meal prep"] });
  // 4. Filled by hand in the console.
  await shift({ zip: "33130", starts: at(6, 8), ends: at(6, 16), role: "LPN", language: "Spanish", pay: [28, 32], status: "filled",
                filledBy: "Lucía Herrera", filledVia: "manual" });
  // 5. Cancelled.
  await shift({ zip: "33142", starts: at(1, 14), ends: at(1, 18), role: "HHA", pay: [17, 19], status: "cancelled" });

  const log = (userId, action, detail, minutesAgo) =>
    tx`insert into audit_log (agency_id, user_id, action, detail, at) values (${m.id}, ${userId}, ${action}, ${tx.json({ ...detail, demo: true })}, ${new Date(Date.now() - minutesAgo * 60000)})`;
  await log(m.schedulerId, "shift.offers_sent", { shift: s1.number, sent: 3, skipped: 1, reasons: { "not-screened": 1 } }, 130);
  await log(cg["Yanelis Ferrer"].id, "shift.filled", { shift: s1.number, via: "text" }, 120);
  await log(m.schedulerId, "shift.offers_sent", { shift: s2.number, sent: 2, skipped: 1, reasons: { "no-texts": 1 } }, 25);
  await log(m.schedulerId, "shift.offers_sent", { shift: s2.number, sent: 0, skipped: 1, reasons: { "not-screened": 1 } }, 20);
  await log(m.ownerId, "document.viewed", { caregiver: cg["Jean-Robert Pierre"].id, doc: "license" }, 300);
  await log(cg["Marisol Acosta"].id, "documents.shared", { caregiver: cg["Marisol Acosta"].id, count: 4, days: 30 }, 2000);
});

console.log("Demo data added. Accounts (sign in with: node scripts/admin.mjs code <email>):");
for (const a of AGENCIES) console.log(`  ${a.name.padEnd(30)} ${a.owner}${a.scheduler ? `, ${a.scheduler}` : ""}`);
console.log("  Admin                          admin@cercana-demo.example");
console.log("  Caregivers                     <first>.<last>@caregiver.example, e.g. yanelis.ferrer@caregiver.example");
await sql.end();
