begin;

-- Serialize the short ledger transitions, including the global circuit breaker.
-- No lock is held while calling a provider.
create table public.intake_control (
  singleton boolean primary key default true check (singleton),
  stopped_at timestamptz
);
insert into public.intake_control default values;
alter table public.intake_control enable row level security;
revoke all on public.intake_control from public, anon, authenticated, service_role;

alter table public.intake_reservations
  add column observed_micro_usd numeric check (observed_micro_usd >= 0 and
    observed_micro_usd < 'Infinity'::numeric and observed_micro_usd = trunc(observed_micro_usd)),
  add column invariant_failed boolean not null default false;

create function public.intake_budget(p_id uuid, p_action text, p_amount numeric default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  stopped boolean;
  stamp timestamptz;
  today date;
  r public.intake_reservations%rowtype;
  charge bigint;
  violation boolean;
begin
  if p_id is null or p_action is null or p_action not in ('reserve','dispatch','release','settle','violation')
    or (p_amount is not null and (p_amount < 0 or p_amount >= 'Infinity'::numeric or p_amount <> trunc(p_amount)))
    then return '{"code":"invalid"}'; end if;

  select stopped_at is not null into strict stopped from public.intake_control where singleton for update;
  select * into r from public.intake_reservations where request_id=p_id for update;
  stamp := clock_timestamp();
  today := (stamp at time zone 'UTC')::date;

  if p_action='reserve' then
    if stopped then return '{"code":"stopped"}'; end if;
    if r.request_id is not null then return '{"code":"duplicate"}'; end if;
    if p_amount is null or p_amount not between 1 and 5000000 then return '{"code":"invalid"}'; end if;
    insert into public.budget_days(utc_day) values(today) on conflict do nothing;
    update public.budget_days set reserved_micro_usd=reserved_micro_usd+p_amount::bigint
      where utc_day=today and reserved_micro_usd+settled_micro_usd+p_amount <= 5000000;
    if not found then
      return jsonb_build_object('code','exhausted','retry',greatest(1,
        ceil(extract(epoch from ((today+1)::timestamp - (stamp at time zone 'UTC'))))::int));
    end if;
    insert into public.intake_reservations(request_id,utc_day,maximum_micro_usd,created_at)
      values(p_id,today,p_amount::bigint,stamp);
    return '{"code":"reserved"}';
  end if;

  if r.request_id is null then return '{"code":"missing"}'; end if;
  if p_action in ('dispatch','release') then
    if r.status <> 'reserved' then return '{"code":"duplicate"}'; end if;
    if p_action='dispatch' and not stopped and today=r.utc_day then
      update public.intake_reservations set status='dispatched',dispatched_at=stamp where request_id=p_id;
      return '{"code":"dispatched"}';
    end if;
    -- A denied dispatch is still provably unsent.
    update public.budget_days set reserved_micro_usd=reserved_micro_usd-r.maximum_micro_usd where utc_day=r.utc_day;
    update public.intake_reservations set status='released',closed_at=stamp where request_id=p_id;
    return '{"code":"released"}';
  end if;

  violation := p_action='violation' or coalesce(p_amount>r.maximum_micro_usd,false);
  if r.status='settled' then
    if r.observed_micro_usd is not distinct from p_amount and r.invariant_failed=violation
      then return '{"code":"replayed"}'; end if;
    return '{"code":"conflict"}';
  end if;
  if r.status <> 'dispatched' then return '{"code":"invalid"}'; end if;
  if violation then
    update public.intake_control set stopped_at=coalesce(stopped_at,stamp) where singleton;
  end if;
  -- Preserve the full observation separately even when it exceeds the ledger bound.
  charge := case when violation or p_amount is null then r.maximum_micro_usd else p_amount::bigint end;
  update public.budget_days set reserved_micro_usd=reserved_micro_usd-r.maximum_micro_usd,
    settled_micro_usd=settled_micro_usd+charge where utc_day=r.utc_day;
  update public.intake_reservations set status='settled',closed_at=stamp,charged_micro_usd=charge,
    observed_micro_usd=p_amount,invariant_failed=violation where request_id=p_id;
  return jsonb_build_object('code',case when violation then 'stopped' else 'settled' end);
end;
$$;
revoke all on function public.intake_budget(uuid,text,numeric) from public,anon,authenticated,service_role;
grant execute on function public.intake_budget(uuid,text,numeric) to service_role;
commit;
