-- Text offers (P2). Agencies send an open shift to connected, screened caregivers who opted in
-- to texts. The first caregiver to reply 1 gets it; everyone else's offer closes.
-- Caregivers' numbers never leave Cercana: agencies see names and offer status only.

-- Caregiver texting state. mobile_e164 is the normalised copy used for sending and matching replies.
alter table caregiver_profiles
  add column mobile_e164   text,
  add column sms_status    text not null default 'none' check (sms_status in ('none', 'opted_in', 'opted_out')),
  add column sms_lang      text not null default 'en' check (sms_lang in ('en', 'es')),
  add column sms_opt_in_at timestamptz;
update caregiver_profiles set mobile_e164 = case
    when length(regexp_replace(mobile, '\D', '', 'g')) = 10 then '+1' || regexp_replace(mobile, '\D', '', 'g')
    when length(regexp_replace(mobile, '\D', '', 'g')) = 11 and regexp_replace(mobile, '\D', '', 'g') like '1%' then '+' || regexp_replace(mobile, '\D', '', 'g')
  end
  where mobile is not null;
create index on caregiver_profiles (mobile_e164);

-- Proof of consent for the carriers: every opt-in and opt-out, with the exact wording or keyword.
create table sms_consent_events (
  id         bigserial primary key,
  phone      text not null,                     -- E.164
  user_id    uuid references users(id) on delete set null,
  event      text not null check (event in ('opt_in', 'opt_out')),
  channel    text not null check (channel in ('web', 'sms')),
  wording    text not null,                     -- checkbox text shown, or the keyword received
  created_at timestamptz not null default now()
);
create index on sms_consent_events (phone, created_at desc);

-- Numbers that texted STOP. Nothing is ever sent to these until they text START again,
-- whoever the number belongs to now.
create table sms_suppressions (
  phone      text primary key,
  created_at timestamptz not null default now()
);

-- Which screened caregivers an agency may offer shifts to. The agency confirms the caregiver is
-- eligible in the state Clearinghouse; only the date is kept, never criminal history.
alter table connections
  add column screened_on date,
  add column screened_by uuid references users(id) on delete set null;

alter table shifts
  add column filled_by uuid references users(id) on delete set null,
  add column filled_at timestamptz,
  add column filled_via text check (filled_via in ('text', 'manual'));

create table shift_offers (
  id           uuid primary key default gen_random_uuid(),
  shift_id     uuid not null references shifts(id) on delete cascade,
  caregiver_id uuid not null references users(id) on delete cascade,
  status       text not null default 'queued' check (status in ('queued', 'sent', 'accepted', 'declined', 'late', 'closed', 'failed')),
  lang         text not null default 'en' check (lang in ('en', 'es')),
  sent_by      uuid references users(id) on delete set null,
  sent_at      timestamptz,
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (shift_id, caregiver_id)
);
create index on shift_offers (caregiver_id, status, sent_at desc);
-- At most one winner per shift, so "first yes wins" holds even if two replies race.
create unique index shift_offers_one_winner on shift_offers (shift_id) where status = 'accepted';

-- Every text in and out, for delivery status and disputes. Holds shift details, never health data.
create table sms_messages (
  id           bigserial primary key,
  direction    text not null check (direction in ('out', 'in')),
  phone        text not null,
  body         text not null,
  offer_id     uuid references shift_offers(id) on delete set null,
  provider_sid text unique,
  status       text not null,   -- Twilio's status, or 'simulated' when no Twilio keys are set
  error_code   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on sms_messages (phone, created_at desc);
