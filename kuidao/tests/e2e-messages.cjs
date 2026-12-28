// End-to-end: messages between a connected agency and caregiver, and refusal for everyone else.
// Usage: node tests/e2e-messages.cjs [screenshot-dir]   (needs the app on :3001, Mailpit on :8025 and the dev database container)
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { createHash, randomBytes } = require("node:crypto");

const BASE = process.env.BASE ?? "http://localhost:3001", MAIL = process.env.MAIL ?? "http://localhost:8025";
const DB = process.env.DB_CONTAINER ?? "cercana-dev-db";
const shots = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, m) => { if (!c) throw new Error("FAIL: " + m); console.log("ok -", m); };
const psql = (q) => execFileSync("docker", ["exec", DB, "psql", "-U", "cercana", "-qtA", "-v", "ON_ERROR_STOP=1", "-c", q]).toString().trim();

const tag = Date.now().toString(36);
const mailCount = async (email) => (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json()).messages?.length ?? 0;
async function mails(email, n) {
  for (let i = 0; i < 20 && (await mailCount(email)) < n; i++) await sleep(250);
  const r = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json();
  return Promise.all((r.messages ?? []).map(async (m) => (await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json()).Text));
}

// Accounts are created in the database; signing up through the pages is covered by the other two tests.
function agency(name, status = "approved") {
  const email = `${name.toLowerCase()}-${tag}@example.test`;
  const user = psql(`insert into users (email, kind) values ('${email}', 'agency') returning id`);
  const id = psql(`insert into agencies (name, agency_type, license_number, zip, status) values ('${name} ${tag}', 'Home health', 'HHA-1', '33125', '${status}') returning id`);
  psql(`insert into agency_members (agency_id, user_id, role) values ('${id}', '${user}', 'owner')`);
  return { id, user, email, name: `${name} ${tag}` };
}
function caregiver(first, last) {
  const email = `${first.toLowerCase()}-${tag}@example.test`;
  const id = psql(`insert into users (email, name, kind) values ('${email}', '${first} ${last}', 'caregiver') returning id`);
  psql(`insert into caregiver_profiles (user_id, first_name, last_name, zip, role, languages) values ('${id}', '${first}', '${last}', '33135', 'HHA', '{Spanish}')`);
  return { id, user: id, email };
}
const connect = (a, c, status) => psql(`insert into connections (agency_id, caregiver_id, status) values ('${a.id}', '${c.id}', '${status}')`);
const stored = (a, c) => Number(psql(`select count(*) from messages where agency_id = '${a.id}' and caregiver_id = '${c.id}'`));

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function login(who, viewport, lang = "en") {
    const token = randomBytes(24).toString("hex");
    psql(`insert into sessions (id, user_id, expires_at) values ('${createHash("sha256").update(token).digest("hex")}', '${who.user}', now() + interval '1 hour')`);
    const ctx = await b.newContext({ viewport, locale: lang });
    await ctx.addCookies([{ name: "cercana_session", value: token, url: BASE }]);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    return p;
  }

  const sunrise = agency("Sunrise"), other = agency("Harbor");
  const maria = caregiver("Maria", "Lopez"), rosa = caregiver("Rosa", "Vega"), ines = caregiver("Ines", "Mora");
  connect(sunrise, maria, "connected"); connect(sunrise, rosa, "requested"); connect(other, ines, "connected");
  const a = await login(sunrise, { width: 1280, height: 860 });
  const q = await login(maria, { width: 420, height: 860 });

  // ---- the office writes
  await a.goto(`${BASE}/app/messages`); await a.getByRole("link", { name: /Maria L\./ }).waitFor();
  ok(!(await a.getByText("Sample data.").count()), "no sample-data banner on messages");
  const inbox = await a.locator("main").innerText();
  ok(!/Lopez/.test(inbox) && !/Rosa|Ines/.test(inbox), "office sees only its connected caregiver, without a last name");
  await a.goto(`${BASE}/app/caregivers/${maria.id}`); await a.getByRole("link", { name: "Message Maria" }).click();
  const box = a.getByLabel("Message Maria L.");
  await box.waitFor(); await a.getByRole("button", { name: "Send message" }).click(); await a.getByText("Type a message first.").waitFor();
  ok(stored(sunrise, maria) === 0, "empty message refused");
  const [req] = await Promise.all([
    a.waitForRequest((r) => r.method() === "POST" && r.headers()["next-action"] && (r.postData() ?? "").includes("Good morning")),
    (async () => { await box.fill("Good morning Maria"); await box.press("Enter"); })(),
  ]);
  await a.getByRole("list", { name: "Messages" }).getByText("Good morning Maria").waitFor(); ok((await box.inputValue()) === "", "office message sent and shown");
  const sendAction = req.headers()["next-action"];

  // ---- the caregiver is emailed, reads and answers, in Spanish
  let m = await mails(maria.email, 1);
  ok(m.length === 1 && /te escribió/.test(m[0]) && m[0].includes(`/c/messages?with=${sunrise.id}`) && !/Good morning/.test(m[0]), "caregiver emailed in both languages, without the message text");
  await box.fill("Are you free to talk today?"); await box.press("Enter"); await a.getByRole("list", { name: "Messages" }).getByText("free to talk").waitFor();
  await sleep(500); ok((await mailCount(maria.email)) === 1, "second unread message doesn't send another email");
  await q.goto(`${BASE}/c`); await q.getByRole("link", { name: "Read 2 new messages" }).waitFor(); ok(true, "caregiver home shows 2 new messages");
  await q.evaluate(() => localStorage.setItem("cercana-lang", "es"));
  await q.goto(`${BASE}/c/messages?with=${sunrise.id}`); await q.getByRole("heading", { name: "Mensajes" }).waitFor();
  await q.getByRole("list", { name: "Mensajes" }).getByText("Good morning Maria").waitFor(); await q.getByText("No escribas nombres").waitFor(); ok(true, "caregiver reads the messages with the app in Spanish");
  for (let i = 0; i < 20 && psql(`select count(*) from messages where caregiver_id = '${maria.id}' and read_at is null`) !== "0"; i++) await sleep(250);
  ok(psql(`select count(*) from messages where caregiver_id = '${maria.id}' and read_at is null`) === "0", "opening the conversation marks it read");
  await q.getByLabel(/Mensaje para Sunrise/).fill("Sí, después de las 3 <b>gracias</b>"); await q.getByRole("button", { name: "Enviar mensaje" }).click();
  await q.getByRole("list", { name: "Mensajes" }).getByText("después de las 3 <b>gracias</b>").waitFor(); ok(true, "caregiver answered; text shown as typed");
  if (shots) await q.screenshot({ path: `${shots}/messages-caregiver.png` });
  // The office page is still open: the answer arrives by itself.
  await a.getByRole("list", { name: "Messages" }).getByText("después de las 3").waitFor({ timeout: 25000 }); ok(true, "answer appears for the office without reloading");
  m = await mails(sunrise.email, 1); ok(m.length === 1 && !/después/.test(m[0]), "office emailed, without the message text");
  if (shots) await a.screenshot({ path: `${shots}/messages-agency.png` });

  // ---- unread count in the menu
  await a.goto(`${BASE}/app`);
  await q.getByLabel(/Mensaje para Sunrise/).fill("Hasta luego"); await q.getByRole("button", { name: "Enviar mensaje" }).click(); await q.getByRole("list", { name: "Mensajes" }).getByText("Hasta luego").waitFor();
  await a.reload(); await a.getByRole("navigation", { name: "Console" }).getByRole("link", { name: /Messages.*1/ }).first().waitFor(); ok(true, "menu shows 1 unread message");

  // ---- everyone else is refused: same server call as a real send, from accounts that aren't connected
  const call = (page, path, to) => page.context().request.post(`${BASE}${path}`, {
    headers: { "next-action": sendAction, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", origin: BASE },
    data: JSON.stringify([to, "let me in", false]), maxRedirects: 0,
  });
  const count = stored(sunrise, maria);
  ok(/"ok":true/.test(await (await call(a, "/app/messages", maria.id)).text()) && stored(sunrise, maria) === count + 1, "control: the replayed call works for the connected office");
  const h = await login(other, { width: 1280, height: 860 }), r = await login(rosa, { width: 420, height: 860 });
  ok(/"ok":false/.test(await (await call(h, "/app/messages", maria.id)).text()) && stored(other, maria) === 0, "unconnected office can't send");
  ok(/"ok":false/.test(await (await call(a, "/app/messages", rosa.id)).text()) && stored(sunrise, rosa) === 0, "office can't send while its request is pending");
  ok(/"ok":false/.test(await (await call(r, "/c/messages", sunrise.id)).text()) && stored(sunrise, rosa) === 0, "caregiver can't send before accepting");
  ok(/"ok":false/.test(await (await call(r, "/c/messages", other.id)).text()) && stored(other, rosa) === 0, "caregiver can't send to an office that never asked");
  const out = await b.newContext(); await call(await out.newPage(), "/app/messages", maria.id);
  ok(stored(sunrise, maria) === count + 1, "logged-out call stores nothing");

  await h.goto(`${BASE}/app/messages?with=${maria.id}`); await h.getByText("That conversation isn't available").waitFor();
  ok(!/Good morning|Maria/.test(await h.content()), "unconnected office can't read the conversation");
  await r.goto(`${BASE}/c/messages?with=${sunrise.id}`); await r.getByText("No conversations yet").waitFor();
  ok(!/Good morning|Sunrise/.test(await r.content()), "unconnected caregiver can't read the conversation");
  const o = await out.newPage(); await o.goto(`${BASE}/c/messages?with=${sunrise.id}`); await o.waitForURL(/caregivers\/sign-in/); ok(true, "logged-out visitor sent to log in");
  await o.goto(`${BASE}/app/messages?with=${maria.id}`); ok(!/Good morning/.test(await o.content()), "logged-out demo shows no real messages");

  // ---- losing the connection or the license closes it
  psql(`update agencies set status = 'suspended' where id = '${sunrise.id}'`);
  const before = stored(sunrise, maria);
  ok(/"ok":false/.test(await (await call(a, "/app/messages", maria.id)).text()), "suspended office can't send");
  await a.goto(`${BASE}/app/messages?with=${maria.id}`); await a.getByText("Messages open once your license is verified").waitFor(); ok(!/Good morning/.test(await a.content()), "suspended office can't read");
  await q.reload(); await q.getByText("la licencia de esta agencia no está verificada").waitFor(); ok(true, "caregiver keeps the history but can't write to a suspended office");
  psql(`update agencies set status = 'approved' where id = '${sunrise.id}'`);
  psql(`update connections set status = 'declined' where agency_id = '${sunrise.id}' and caregiver_id = '${maria.id}'`);
  ok(/"ok":false/.test(await (await call(q, "/c/messages", sunrise.id)).text()) && stored(sunrise, maria) === before, "nobody can send once the connection ends");
  await a.goto(`${BASE}/app/messages?with=${maria.id}`); await a.getByText("No conversations yet").waitFor(); ok(!/Good morning/.test(await a.content()), "the conversation closes with the connection");

  ok(psql(`select count(*) from audit_log where action = 'message.sent' and agency_id = '${sunrise.id}' and detail::text like '%Good morning%'`) === "0", "message text isn't in the audit log");
  ok(errs.length === 0, "no page errors " + errs.join(" | "));
  await b.close();
})().catch((e) => { console.error(e.message.split("\n").slice(0, 6).join("\n")); process.exit(1); });
