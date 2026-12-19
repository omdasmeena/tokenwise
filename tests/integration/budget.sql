-- Disposable database as migration owner, with all six migrations.
begin;
do $$
declare
  k uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  inflight uuid := gen_random_uuid();
  prior uuid := gen_random_uuid();
  d date := (clock_timestamp() at time zone 'UTC')::date;
  actor text;
  result jsonb;
begin
  foreach actor in array array['anon','authenticated','service_role'] loop
    if has_function_privilege(actor,'public.intake_budget(uuid,text,numeric)','execute') <> (actor='service_role')
      or has_any_column_privilege(actor,'public.intake_control','select,insert,update')
      or not (select relrowsecurity from pg_class where oid='public.intake_control'::regclass)
      then raise exception 'Budget permissions'; end if;
  end loop;
  begin
    perform public.intake_budget(k,'reserve',5);
    raise exception 'rollback fixture';
  exception when raise_exception then null; end;
  if exists(select from public.intake_reservations where request_id=k) or exists(select from public.budget_days)
    then raise exception 'Rollback'; end if;
  insert into public.budget_days(utc_day,reserved_micro_usd) values(d-1,150);
  -- A completed provider call belongs to its dispatch day even after midnight.
  insert into public.intake_reservations(request_id,utc_day,maximum_micro_usd,status,created_at,dispatched_at)
    values(inflight,d-1,100,'dispatched', (d-1)::timestamp at time zone 'UTC',
      (d-1)::timestamp at time zone 'UTC' + interval '12 hours');
  insert into public.intake_reservations(request_id,utc_day,maximum_micro_usd,created_at)
    values(prior,d-1,50,clock_timestamp()-interval '24 hours');
  set local role service_role;
  if public.intake_budget(inflight,'settle',30)->>'code' is distinct from 'settled'
    or public.intake_budget(inflight,'settle',30)->>'code' is distinct from 'replayed'
    or public.intake_budget(inflight,'settle',31)->>'code' is distinct from 'conflict'
    then raise exception 'Previous day settlement'; end if;
  if public.intake_budget(prior,'dispatch')->>'code' <> 'released'
    or public.intake_budget(prior,'dispatch')->>'code' <> 'duplicate'
    or public.intake_budget(k,'reserve',0)->>'code' <> 'invalid'
    or public.intake_budget(k,'reserve',1.2)->>'code' <> 'invalid'
    or public.intake_budget(k,'reserve',5000000)->>'code' <> 'reserved'
    or public.intake_budget(k,'reserve',1)->>'code' <> 'duplicate'
    then raise exception 'Admission'; end if;
  result := public.intake_budget(b,'reserve',1);
  if result->>'code' <> 'exhausted' or (result->>'retry')::int not between 1 and 86400
    then raise exception 'Ceiling'; end if;
  if public.intake_budget(k,'dispatch')->>'code' <> 'dispatched'
    or public.intake_budget(k,'dispatch')->>'code' <> 'duplicate'
    or public.intake_budget(k,'release')->>'code' <> 'duplicate'
    or public.intake_budget(k,'settle',4999900)->>'code' <> 'settled'
    or public.intake_budget(k,'settle',4999900)->>'code' <> 'replayed'
    or public.intake_budget(k,'settle',0)->>'code' <> 'conflict'
    or public.intake_budget(b,'reserve',101)->>'code' <> 'exhausted'
    or public.intake_budget(b,'reserve',100)->>'code' <> 'reserved'
    or public.intake_budget(b,'release')->>'code' <> 'released'
    or public.intake_budget(b,'release')->>'code' <> 'duplicate'
    then raise exception 'Reconciliation'; end if;
  b := gen_random_uuid();
  if public.intake_budget(b,'reserve',50)->>'code' <> 'reserved'
    or public.intake_budget(b,'dispatch')->>'code' <> 'dispatched'
    or public.intake_budget(b,'settle')->>'code' <> 'settled'
    then raise exception 'Unknown outcome'; end if;
  b := gen_random_uuid();
  if public.intake_budget(b,'reserve',50)->>'code' <> 'reserved'
    or public.intake_budget(b,'dispatch')->>'code' <> 'dispatched'
    or public.intake_budget(b,'settle',51)->>'code' <> 'stopped'
    or public.intake_budget(gen_random_uuid(),'reserve',1)->>'code' <> 'stopped'
    then raise exception 'Shutdown'; end if;
  reset role;
  if not exists(select from public.intake_reservations where request_id=b and invariant_failed
      and observed_micro_usd=51 and charged_micro_usd=50)
    or not exists(select from public.budget_days where utc_day=d and reserved_micro_usd=0 and settled_micro_usd=5000000)
    or not exists(select from public.budget_days where utc_day=d-1 and reserved_micro_usd=0 and settled_micro_usd=30)
    then raise exception 'Ledger'; end if;
end;
$$;
rollback;
