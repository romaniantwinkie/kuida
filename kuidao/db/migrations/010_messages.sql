-- Messages between an agency and a caregiver who are connected. The office shares one inbox;
-- read_at is set when the other side opens the conversation.
-- Numbered 010 because 005 to 009 are taken by branches still in review.
-- Privacy rule still applies: no client (patient) data. The app reminds both sides next to the message box,
-- and message text never goes into emails or the audit log.
create table messages (
  id           bigint generated always as identity primary key,
  agency_id    uuid not null,
  caregiver_id uuid not null,
  sender       text not null check (sender in ('agency', 'caregiver')),
  user_id      uuid references users(id) on delete set null,   -- who typed it
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  foreign key (agency_id, caregiver_id) references connections (agency_id, caregiver_id) on delete cascade
);
create index on messages (agency_id, caregiver_id, id desc);
create index on messages (caregiver_id) where read_at is null;
