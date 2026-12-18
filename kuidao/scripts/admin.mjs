// Admin commands until the admin panel exists. Run inside the app container:
//   docker compose exec app node scripts/admin.mjs list
//   docker compose exec app node scripts/admin.mjs check owner@agency.com verified --expires 2027-06-30 --type "Nurse Registry"
//   docker compose exec app node scripts/admin.mjs check owner@agency.com not_found --note "No match on FloridaHealthFinder"
//   docker compose exec app node scripts/admin.mjs approve owner@agency.com --expires 2027-06-30   (same as check … verified)
//   docker compose exec app node scripts/admin.mjs suspend owner@agency.com --note "Asked to pause"
//   docker compose exec app node scripts/admin.mjs history owner@agency.com
//   docker compose exec app node scripts/admin.mjs make-admin you@example.com
//   docker compose exec app node scripts/admin.mjs code someone@example.com   (prints a 10-minute sign-in code, for demo accounts)
//   docker compose exec app node scripts/admin.mjs purge-files   (removes stored files the database queued for removal)
//   node scripts/admin.mjs vapid   (prints a new key pair for app alerts; put it in the env file once and keep it)
// A check records what the state's licensing site shows (outcomes: verified, not_found, mismatch,
// expired, revoked) and sets the office's status from it. Look the license up first on
// https://quality.healthfinder.fl.gov for Florida offices.
import postgres from "postgres";
import { createHash, generateKeyPairSync, randomInt } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const expires = flag("expires"), type = flag("type"), note = flag("note"), number = flag("number"), source = flag("source"), name = flag("name");
const [cmd, email, outcomeArg] = args;
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });

async function agencyOf(email) {
  const [a] = await sql`
    select a.id, a.name, a.license_number from agencies a join agency_members m on m.agency_id = a.id and m.role = 'owner'
    join users u on u.id = m.user_id where u.email = ${email.toLowerCase()}`;
  if (!a) throw new Error(`No agency owned by ${email}`);
  return a;
}

try {
  if (cmd === "list") {
    const rows = await sql`
      select a.name, a.status, concat_ws(' ', a.license_state, a.license_type, a.license_number) as license,
             to_char(a.license_expires_on, 'YYYY-MM-DD') as expires, a.city, u.email as owner, to_char(a.created_at, 'YYYY-MM-DD') as created
      from agencies a join agency_members m on m.agency_id = a.id and m.role = 'owner' join users u on u.id = m.user_id
      order by a.status = 'pending' desc, a.created_at`;
    console.table(rows);
  } else if ((cmd === "check" || cmd === "approve") && email) {
    const outcome = cmd === "approve" ? "verified" : outcomeArg;
    if (!["verified", "not_found", "mismatch", "expired", "revoked"].includes(outcome)) throw new Error("Outcome must be verified, not_found, mismatch, expired or revoked");
    if (outcome === "verified" && !/^\d{4}-\d{2}-\d{2}$/.test(expires ?? "")) throw new Error("A verified check needs --expires YYYY-MM-DD from the state record");
    const a = await agencyOf(email);
    const [r] = await sql`
      select record_license_check(${a.id}, ${outcome}, ${number ?? a.license_number}, ${type ?? null}, ${name ?? null},
        ${expires ?? null}, ${source ?? null}, ${note ?? null}, ${null}, 'admin-cli') as status`;
    console.log(`${a.name}: ${outcome} → ${r.status}`);
  } else if (cmd === "suspend" && email) {
    const a = await agencyOf(email);
    await sql`update agencies set status = 'suspended', status_reason = ${note ?? "Paused by Cercana."} where id = ${a.id}`;
    await sql`insert into audit_log (agency_id, action, detail) values (${a.id}, 'agency.suspended', ${sql.json({ by: "admin-cli", note: note ?? null })})`;
    console.log(`${a.name}: suspended`);
  } else if (cmd === "history" && email) {
    const a = await agencyOf(email);
    console.table(await sql`
      select to_char(checked_at, 'YYYY-MM-DD HH24:MI') as at, outcome, license_type, license_number, to_char(expires_on, 'YYYY-MM-DD') as expires,
             source, coalesce(checked_by_label, '') as by, coalesce(note, '') as note
      from license_checks where agency_id = ${a.id} order by checked_at desc`);
  } else if (cmd === "purge-files") {
    // Files whose rows a migration deleted (for example documents Cercana no longer stores). Without the
    // row the file can't be decrypted; this removes the ciphertext from disk as well.
    const root = process.env.VAULT_DIR ?? path.join(process.cwd(), "data", "files");
    const rows = await sql`select storage_key from storage_purge`;
    for (const r of rows) {
      const k = r.storage_key;
      if (!/^[0-9a-f]{32}$/.test(k)) continue;
      await rm(path.join(root, k.slice(0, 2), k), { force: true });
      await sql`delete from storage_purge where storage_key = ${k}`;
    }
    console.log(`Removed ${rows.length} file${rows.length === 1 ? "" : "s"} from ${root}`);
  } else if (cmd === "vapid") {
    // Changing these later turns off alerts on every phone until each opens the app again, so make them once.
    const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const pub = publicKey.export({ format: "jwk" });
    const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);
    console.log(`VAPID_PUBLIC_KEY=${raw.toString("base64url")}\nVAPID_PRIVATE_KEY=${privateKey.export({ format: "jwk" }).d}`);
  } else if (cmd === "code" && email) {
    // Same as the emailed sign-in code, printed here instead. Only someone with a shell on the server can run it.
    const [u] = await sql`select id from users where email = ${email.toLowerCase()}`;
    if (!u) throw new Error(`No account for ${email}`);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await sql`insert into login_codes (email, code_hash, expires_at)
              values (${email.toLowerCase()}, ${createHash("sha256").update(code).digest("hex")}, now() + interval '10 minutes')`;
    console.log(`Sign-in code for ${email}: ${code} (valid 10 minutes)`);
  } else if (cmd === "make-admin" && email) {
    const [u] = await sql`select kind from users where email = ${email.toLowerCase()}`;
    if (u && u.kind !== "admin") throw new Error(`${email} already has a ${u.kind} account`);
    if (!u) await sql`insert into users (email, kind) values (${email.toLowerCase()}, 'admin')`;
    console.log(`${email} can sign in as an admin`);
  } else {
    console.log("Usage: node scripts/admin.mjs list | check <owner email> <outcome> [--expires YYYY-MM-DD] [--type T] [--number N] [--name N] [--note N]\n" +
      "       | approve <owner email> --expires YYYY-MM-DD | suspend <owner email> [--note N] | history <owner email> | make-admin <email> | code <email> | purge-files | vapid");
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
