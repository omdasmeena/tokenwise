-- Run as the migration owner on a disposable database, never against customer data.
begin;
do $checks$
declare
  t text;
  r text;
  e uuid;
  s text;
  req uuid := gen_random_uuid();
  day_key date := (now() at time zone 'UTC')::date;
begin
  foreach t in array array['estimates','public_reports','leads','request_keys','budget_days','intake_reservations'] loop
    if not (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass)
      or exists (select 1 from pg_policies where schemaname='public' and tablename=t)
      then raise exception 'RLS failure on %', t; end if;
    foreach r in array array['anon','authenticated'] loop
      if has_any_column_privilege(r, 'public.' || t, 'SELECT, INSERT, UPDATE, REFERENCES')
        or has_table_privilege(r, 'public.' || t, 'DELETE, TRUNCATE, TRIGGER')
        then raise exception 'Unexpected grant on % for %', t, r; end if;
    end loop;
  end loop;

  -- Minimal SQL envelopes. Nested financial validation is a separate application test.
  insert into public.estimates(owner_digest, rows_json, result_json, catalog_version, engine_version, evaluation_date, expires_at)
    values (repeat('a',64), '[{}]', '{"status":"estimated","results":[{}]}', 'test','test', day_key, now()+interval '1 day')
    returning id into e;
  insert into public.public_reports(estimate_id,preview_digest,public_json,expires_at)
    values(e,repeat('d',64),'{"version":1,"catalogVersion":"test","engineVersion":"test","evaluationDate":"2026-12-15","workloads":[{}],"totals":{}}',
      now()+interval '90 days') returning slug into s;
  if length(s) <> 64 then raise exception 'Invalid slug'; end if;
  begin
    update public.public_reports set public_json = public_json || '{"email":"private"}' where slug=s;
    raise exception 'Unexpected public key accepted';
  exception when check_violation then null; end;

  insert into public.leads(email,purpose,estimate_id,report_slug,consent_at,consent_version,email_status)
    values('user@example.test','save_report',e,s,now(),'v1','pending');
  insert into public.leads(email,purpose,consent_at,consent_version,estimated_min_usd,estimated_max_usd)
    values('user@example.test','price_alert',now(),'v1',0.0000064,4611686018427387.392);
  if not exists (select from public.leads where estimated_max_usd=4611686018427387.392 and estimated_min_usd=0.0000064)
    then raise exception 'Lost decimal precision'; end if;
  begin
    insert into public.leads(email,purpose,consent_at,consent_version)
      values('USER@example.test','price_alert',now(),'v1');
    raise exception 'Duplicate active alert';
  exception when unique_violation then null; end;
  update public.leads set status='withdrawn' where purpose='price_alert' and email='user@example.test';
  insert into public.leads(email,purpose,consent_at,consent_version)
    values('user@example.test','price_alert',now(),'v1'),('user@example.test','meterline',now(),'v1'),
          ('user@example.test','meterline',now(),'v1');
  delete from public.estimates where id=e;
  if not exists(select from public.public_reports where slug=s and estimate_id is null)
    then raise exception 'Report lost on estimate expiry'; end if;
  delete from public.public_reports where slug=s;
  if not exists(select from public.leads where purpose='save_report' and report_slug is null and estimate_id is null)
    then raise exception 'Lead lost on report expiry'; end if;

  insert into public.request_keys(session_digest,route,request_id,payload_digest,expires_at)
    values(repeat('b',64),'reports',req,repeat('c',64),now()+interval '1 day');
  begin
    insert into public.request_keys(session_digest,route,request_id,payload_digest,expires_at)
      values(repeat('b',64),'reports',req,repeat('d',64),now()+interval '1 day');
    raise exception 'Replay accepted';
  exception when unique_violation then null; end;

  insert into public.budget_days(utc_day,reserved_micro_usd,settled_micro_usd) values(day_key,10,4999990);
  begin
    update public.budget_days set reserved_micro_usd=11 where utc_day=day_key;
    raise exception 'Over cap';
  exception when check_violation then null; end;
  begin
    update public.budget_days set settled_micro_usd=-1 where utc_day=day_key;
    raise exception 'Negative settlement';
  exception when check_violation then null; end;
  insert into public.intake_reservations(request_id,utc_day,maximum_micro_usd) values(req,day_key,10);
  begin
    insert into public.intake_reservations(request_id,utc_day,maximum_micro_usd) values(req,day_key,10);
    raise exception 'Duplicate reservation';
  exception when unique_violation then null; end;
  begin
    update public.intake_reservations set status='dispatched', dispatched_at=now()+interval '1 day' where request_id=req;
    raise exception 'Wrong UTC day';
  exception when check_violation then null; end;
  update public.intake_reservations set status='dispatched', dispatched_at=now() where request_id=req;
  begin
    update public.intake_reservations set status='settled', charged_micro_usd=11, closed_at=now() where request_id=req;
    raise exception 'Excess charge';
  exception when check_violation then null; end;
  update public.intake_reservations set status='settled', charged_micro_usd=10, closed_at=now() where request_id=req;
end
$checks$;

set local role service_role;
select id from public.estimates limit 1;
do $check$ begin
  perform email from public.leads;
  raise exception 'Unexpected private access';
exception when insufficient_privilege then null; end $check$;
reset role;

-- Temporarily grant privileges to isolate the policy layer from table ACLs.
grant usage on schema public to anon, authenticated;
grant select, insert on public.budget_days to anon, authenticated;
set local role anon;
do $check$ begin
  if exists(select from public.budget_days) then raise exception 'Anonymous RLS leak'; end if;
  begin
    insert into public.budget_days(utc_day) values ('2040-01-01');
    raise exception 'Anonymous write';
  exception when insufficient_privilege then null; end;
end $check$;
reset role;
set local role authenticated;
do $check$ begin
  if exists(select from public.budget_days) then raise exception 'Authenticated RLS leak'; end if;
end $check$;
reset role;
rollback;
