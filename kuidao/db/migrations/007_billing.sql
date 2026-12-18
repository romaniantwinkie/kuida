-- Agency subscriptions. Caregivers never pay. The first 50 agencies get six months free
-- (the founding offer); the spot is claimed in the database so the 51st can't slip in.
-- Card details never touch Cercana: Stripe Checkout and the Stripe billing portal hold them.

alter table agencies
  add column founding_number        int unique check (founding_number between 1 and 50),
  add column billing_status         text not null default 'none'
    check (billing_status in ('none', 'trialing', 'active', 'past_due', 'canceled')),
  add column trial_ends_at          timestamptz,
  add column current_period_end     timestamptz,
  add column cancel_at_period_end   boolean not null default false,
  add column stripe_customer_id     text unique,
  add column stripe_subscription_id text unique;

-- Every Stripe webhook event once, so a retried delivery is ignored.
create table billing_events (
  id          text primary key,          -- Stripe's event id, or 'demo-…' for demo mode
  agency_id   uuid references agencies(id) on delete set null,
  type        text not null,
  summary     jsonb not null default '{}',
  received_at timestamptz not null default now()
);
create index on billing_events (agency_id, received_at desc);

-- Gives the agency the next founding number if one is left and it has none yet.
-- Returns its number, or null when all 50 are taken. Serialized by an advisory lock.
create function claim_founding_spot(p_agency uuid) returns int
language plpgsql as $$
declare
  v_have int;
  v_next int;
begin
  perform pg_advisory_xact_lock(hashtext('cercana.founding'));
  select founding_number into v_have from agencies where id = p_agency for update;
  if v_have is not null then return v_have; end if;
  select coalesce(max(founding_number), 0) + 1 into v_next from agencies;
  if v_next > 50 then return null; end if;
  update agencies set founding_number = v_next where id = p_agency;
  insert into audit_log (agency_id, action, detail) values (p_agency, 'billing.founding_spot', jsonb_build_object('number', v_next));
  return v_next;
end $$;
