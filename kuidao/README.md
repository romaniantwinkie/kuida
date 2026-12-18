# Cercana (`kuidao/`)

A full UI/theme redesign of Cercana, built as a **standalone copy** of the app.
The original site at the repo root is untouched. This folder has its own
`package.json` and can be moved into its own repository as-is.

```bash
cd kuidao
npm install
npm run dev        # http://localhost:3001 (the original app keeps :3000)
```

Without a database the site runs as a clickable **demo** with sample data. With one, accounts are live.

## Live mode (accounts, shifts, profiles)

**Homelab / server:** see [`deploy/HOMELAB.md`](deploy/HOMELAB.md): `cp .env.example .env`, then `docker compose --profile mail up -d --build`.

**Local development with a real database:**

```bash
docker run -d --name cercana-db -e POSTGRES_USER=cercana -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=cercana -p 5432:5432 postgis/postgis:16-3.4-alpine
docker run -d --name cercana-mail -p 8025:8025 -p 1025:1025 axllent/mailpit:v1.20
printf 'DATABASE_URL=postgres://cercana:devpass@localhost:5432/cercana\nSMTP_URL=smtp://localhost:1025\nAPP_URL=http://localhost:3001\n' > .env.local
node --env-file=.env.local scripts/migrate.mjs
npm run dev        # login codes appear at http://localhost:8025
```

**Demo data:** `node --env-file=.env.local scripts/seed-demo.mjs` fills the database with made-up agencies (one approved, one
waiting for its license check, one suspended), ten caregivers, connections, shifts in every status and text offers with
their simulated texts. Names are invented, emails use `.example` and phones `555-01xx`, so nothing reaches a real person.
`--reset` replaces it and `--remove` takes it out. Sign in as any demo account with `node scripts/admin.mjs code <email>`.
In the container: `docker compose exec -e ALLOW_DEMO_SEED=1 app node scripts/seed-demo.mjs`.

What's live today:

| Area | Live | Still sample data |
|---|---|---|
| Accounts | Agency sign-up (office + owner), caregiver sign-up, email-code login (no passwords), log out | |
| Agency console | Today, Shifts (add, edit, fill, cancel) with **ranked real caregivers** per shift, **Find caregivers** by address, **Roster** import + email invites, **Connect** requests, caregiver profiles with **documents vs. your checklist**, Required documents, Team | Messages, Copilot, Compliance log (marked "Sample data") |
| Caregiver app | Profile, availability, visibility, **connect requests**, **encrypted document vault** (upload, share per agency for 30 days, view log, requests), **shift offers by text and app alert**, accept or pass in the app (`myOffers`, `respondToOffer`), **sign-in by texted code** (`requestPhoneCode`, `verifyPhoneCode`), app alerts (`savePushSubscription`) | Offers and alerts screens |
| Billing | Plans with the founding offer (first 50 agencies get 6 months free, claimed in the database), Stripe Checkout and webhooks when `STRIPE_SECRET_KEY` is set, instant demo subscriptions when it isn't | Billing screen |
| Compliance | Real log from the audit trail (`src/server/compliance.ts`), CSV at `/api/compliance/export` | Compliance screen still shows sample rows |
| Admin | `node scripts/admin.mjs list / check / approve / suspend / history / code`; `adminOverview()` and `licenseHistory()` for an admin page; admins sign in to `/admin` | Admin page |

**Homepage and UI details (Nov 2026):** hero timeline (call-out → offers → filled), live status line, founding-offer ticker counting real
spots, numbered sections, *Post · Match · Fill*, a sample compliance record, "No patient data. Ever.", six short product clips
(`public/clips/`, recorded from the app), a book-a-demo calendar (saved to `demo_requests`, emailed to `ADMIN_EMAIL`) and an
illustrated Miami footer. Caregivers site: walking/cycling street scene, flip-over "Cercana card" with QR, live open-shifts line.
In the app: flip ID cards, a shareable caregiver card (QR opens `/app/caregivers/[id]` for approved agencies), a "you're connected" confirmation for caregivers,
a centered Copilot box with ↵/⇧↵ hints and history, count chips + sort + "/" search on Shifts and Roster, Upcoming/Past tabs,
sliding switches, "saved automatically" drafts, and a "who's editing this shift" notice. A copy of the previous version is in
`../snapshots/`.

**Privacy by design:** Cercana stores no client (patient) data. A shift holds the neighborhood, ZIP, time, role and pay.
Locations are rounded to ~1 km. The agency gives the visit address to the confirmed caregiver itself.
Server code lives in `src/server/` (database, sessions, email, server actions); the schema is `db/migrations/`.

## Caregiver phone app

Agencies work at a computer; caregivers work from their phones. The backend treats the caregiver side as an app:

- **Alerts beside texts.** An offer goes out by text (if the caregiver opted in) and as an app alert (if they turned alerts on). A caregiver with either can get offers; one with neither is held back as `no-texts`. Every open offer also waits in the app. `shift_offers.channels` records how each one went: `sms`, `push`, or `app` (shown in the app when the alert couldn't be delivered).
- **Answer in the app.** `respondToOffer({ offerId, accept })` uses the same first-yes-wins lock as a text reply, so a tap and a text at the same moment can't both win. The agency gets the same email, saying it was accepted in the app.
- **Web Push, no library.** `src/server/push-core.ts` encrypts with aes128gcm (RFC 8291, checked against the RFC test vector) and signs with VAPID (RFC 8292). Make keys once with `node scripts/admin.mjs vapid`. Without keys, alerts are logged instead of sent.
- **Sign-in by text.** `requestPhoneCode({ mobile })` texts a 6-digit code to a caregiver's mobile; the text ends in the WebOTP line so phones offer to fill it in. The code never lands in the message log. Caregiver sessions last 180 days and renew as they use the app; agency sessions stay at 30.
- **The service worker** gets `{ title, body, url, tag }` as JSON in each push. Show it with `showNotification(title, { body, tag, data: { url } })` and open `url` on click.

Alerts follow the browser's push rules: Android Chrome supports them in the browser; iPhone needs iOS 16.4+ and the app added to the Home Screen. Wrapped as a store app later, the same endpoints work.

## What's inside

| Route | What it is |
|---|---|
| `/` | **Agency site**: live outreach hero, product grid, Find caregivers map, Copilot demo, pricing with the founding offer, FAQ |
| `/caregivers` | **Caregiver site**: credential vault (main feature), how it works, "Free, always" pricing, FAQ. Own nav, login (`/caregivers/sign-in`) and signup (`/caregivers/signup`) |
| `/pricing` | 3 plans + comparison table |
| `/app` | **Agency console**, "Today": overnight brief, KPIs, needs-attention queue with fill chance, activity, week coverage. ⌘K / Ctrl K searches everything |
| `/app/shifts` · `/app/shifts/[id]` | Shift list → **match board**: explainable scores, hard-rule screening, map, automated outreach waves with auto-backfill |
| `/app/search` | **Exact-address search** with autocomplete → ranked caregivers on the map |
| `/app/messages` | Inbox: threads relayed by text, with translation; no phone numbers |
| `/app/compliance` | Compliance log: document views, credential checks, blocked offers |
| `/app/roster` | Roster with search, filters, clickable rows → profile slide-over, CSV import with column mapping and invite tracking |
| `/app/copilot` | Coordinator copilot (rule-based demo built on the same scoring) |
| `/c` | Caregiver app (EN/ES): offers from licensed agencies, open-shift board, messages, document vault, schedule, pay and settings |
| `/signup/agency`, `/sign-in`, `/legal` | Agency onboarding and login. `/signup/caregiver` redirects to `/caregivers/signup` |

## Design system

Decisions are written down in **`.ux-profile.md`** (VectorLab UX skills profile). In short:

- **Slate + one clinical blue** (`--brand`). Tokens live in `src/lib/palettes.json`; run `node scripts/build-palettes.mjs` to
  regenerate `src/app/palettes.css` (it fails if any pair misses WCAG AA). Light is the default; dark mode is available.
- **Inter** at 400/500/600. The caregiver app has an "Easier-to-read text" setting (Atkinson Hyperlegible).
- 44px hit targets, visible focus, 1px borders + soft shadows, 150–200ms motion, `prefers-reduced-motion` honoured.
- Building blocks in `src/components/ui/`: Button, IconButton (real tooltip + aria-label), SlideOver and Dialog
  (focus trap + restore), Toast (aria-live), Field (blur-first validation), EmptyState, Skeleton, Badge (status only).
- **Map styles:** Aerial photo (default), Streets, Drive time. Every map can expand to full screen.

## Find caregivers by exact address

`/app/search` has an address box with type-ahead suggestions (Esri World Geocoding, no key needed for demos).
Picking an address places the client at the real location, ranks the roster around it, and switches the demo office to
the nearest metro if needed. Production: use a keyed geocoder behind the server so addresses aren't logged client-side.

## Agencies vs caregivers

The two audiences never see each other's marketing. The header has a "For agencies | For caregivers" switch, and
nav, CTAs, login and footer follow the side you're on (`src/lib/audience.ts`).
- **Agencies**: flat per-location plans. **Founding offer: first 50 agencies get 6 months free** (`FOUNDING_OFFER` in `src/lib/product.ts`).
- **Caregivers**: free, always, with no fees and no cut of pay.
- No data export: there is no export option on either side.

## Caregiver profiles & credential vault

- Every caregiver has a profile picture: illustrated DiceBear "Notionists" avatars (CC0), generated locally, as a demo stand-in for uploaded photos.
  Caregivers add a real photo in signup step 1.
- Clicking a caregiver anywhere in the console (roster, match board, copilot) opens a **contact card**: photo, role,
  experience, area, languages, availability, vault credentials and skills. It has **no phone number or email**;
  contact goes through Cercana messages and offers.
- **Credential vault** (`src/components/credential-vault.tsx`, English/Spanish): caregivers upload ID, certificate,
  background check, TB and CPR once, then share **per document, per agency, for 30 days** (extendable, revocable).
  Agencies can request a document and the caregiver approves or declines. Includes I-9/W-4 e-sign, expiry text
  reminders and a "who viewed" log. Agencies view, never download. The demo keeps uploads in the browser; a real build
  needs encrypted storage, signed short-lived URLs, an audit log and primary-source license checks where states offer them.

## Nationwide

Nothing is tied to one state or city:
- License, background check and legal copy is generic, and agency signup asks for state + city.
- Drawn maps use placeholder neighborhoods (Northside, Downtown, Westfield…).
- The office switcher in the console sidebar moves the demo office between 9 metros
  (Miami is the default; also Atlanta, Chicago, Dallas, Denver, Houston, Los Angeles, Philadelphia, Phoenix).
  Real-tile maps re-center there. See `src/lib/regions.ts`.

## Matching engine

`src/lib/match.ts` is real, explainable code. The demo data is the only fake part.
- **Hard rules** (ineligible): role below required, expired credential, required language
  missing, no availability overlap, or the caregiver who called out.
- **Score /100**: availability 30 · distance 20 · language 15 · skills & role 15 · continuity 10 · reliability 10.
- **Flags**: credential expiring ≤30d, long commute. No overtime logic: caregivers are independent contractors.

All data is mock data (`src/lib/data.ts`). Accounts, SMS, and maps aren't wired yet.
See `IDEAS.md` for the competitor review and roadmap.
