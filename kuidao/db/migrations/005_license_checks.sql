-- Agency license checks. Before an office can connect with caregivers, someone at Cercana looks
-- its license up on the state's public site (FloridaHealthFinder for Florida) and records what
-- the state shows. Every approval or suspension now goes through a check row, so there is a
-- record of who verified what, against which source, and when.

alter table agencies
  add column license_type       text,         -- as the state lists it, e.g. 'Nurse Registry'
  add column license_expires_on date,
  add column status_reason      text,         -- why it is pending or suspended, in plain words
  add column last_checked_at    timestamptz;

create table license_checks (
  id               uuid primary key default gen_random_uuid(),
  agency_id        uuid not null references agencies(id) on delete cascade,
  outcome          text not null check (outcome in ('verified', 'not_found', 'mismatch', 'expired', 'revoked')),
  license_number   text not null,  -- the number as the state's record shows it
  license_type     text,
  licensed_name    text,           -- legal name on the state's record
  expires_on       date,
  source           text not null default 'FloridaHealthFinder',
  note             text,
  checked_by       uuid references users(id) on delete set null,
  checked_by_label text,           -- 'admin-cli' when recorded from the command line
  checked_at       timestamptz not null default now()
);
create index on license_checks (agency_id, checked_at desc);

-- One rule for the admin panel and the command line:
--   verified                         -> approved
--   expired or revoked               -> suspended
--   not_found or mismatch            -> suspended if it was approved, else stays pending
create function record_license_check(
  p_agency uuid, p_outcome text, p_number text, p_type text, p_name text, p_expires date,
  p_source text, p_note text, p_by uuid, p_by_label text
) returns text language plpgsql as $$
declare
  v_old text;
  v_new text;
begin
  select status into v_old from agencies where id = p_agency for update;
  if v_old is null then raise exception 'agency % not found', p_agency; end if;
  insert into license_checks (agency_id, outcome, license_number, license_type, licensed_name, expires_on, source, note, checked_by, checked_by_label)
  values (p_agency, p_outcome, p_number, p_type, p_name, p_expires, coalesce(p_source, 'FloridaHealthFinder'), p_note, p_by, p_by_label);
  v_new := case
    when p_outcome = 'verified' then 'approved'
    when p_outcome in ('expired', 'revoked') then 'suspended'
    when v_old = 'approved' then 'suspended'
    else v_old
  end;
  update agencies set
    status = v_new,
    approved_at = case when v_new = 'approved' and v_old <> 'approved' then now() else approved_at end,
    license_type = coalesce(p_type, license_type),
    license_expires_on = case when p_outcome = 'verified' then p_expires else license_expires_on end,
    status_reason = case
      when v_new = 'approved' then null
      when p_outcome = 'not_found' then 'The state record for this license number could not be found.'
      when p_outcome = 'mismatch' then 'The state record does not match the office name or license type.'
      when p_outcome = 'expired' then 'The license has expired.'
      when p_outcome = 'revoked' then 'The state shows the license as revoked or inactive.'
    end,
    last_checked_at = now()
  where id = p_agency;
  insert into audit_log (agency_id, user_id, action, detail)
  values (p_agency, p_by, 'agency.license_check',
          jsonb_build_object('outcome', p_outcome, 'from', v_old, 'to', v_new, 'license', p_number, 'source', coalesce(p_source, 'FloridaHealthFinder'), 'by', coalesce(p_by_label, 'admin')));
  return v_new;
end $$;
