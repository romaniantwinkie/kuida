-- The caregiver phone app: push alerts beside texts, replies from inside the app, and sign-in by text.

-- One row per phone or browser that allowed alerts. Removed when the push service says it is gone.
create table push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz,
  failures    int not null default 0
);
create index on push_subscriptions (user_id);

-- How each offer reached the caregiver, so turning texts off doesn't close offers the app still shows.
alter table shift_offers add column channels text[] not null default '{}';
update shift_offers set channels = '{sms}' where sent_at is not null;

-- A shift can now be won from the app as well as by text.
alter table shifts drop constraint if exists shifts_filled_via_check;
alter table shifts add constraint shifts_filled_via_check check (filled_via in ('text', 'app', 'manual'));

-- Sign-in codes can go by text. The code is still tied to the account's email; channel says how it was sent.
alter table login_codes add column channel text not null default 'email' check (channel in ('email', 'sms'));

-- Where a session came from, so a phone stays signed in longer than a shared office computer.
alter table sessions add column client text not null default 'web' check (client in ('web', 'app'));
