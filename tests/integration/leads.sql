-- Empty disposable database only. Run as migration owner after both migrations.
begin;
do $$
declare
  actor text;
begin
  foreach actor in array array['anon','authenticated','service_role'] loop
    if has_function_privilege(actor, 'public.capture_lead(uuid,text,text,text,text,text)', 'execute')
       <> (actor = 'service_role') then raise exception 'Wrong RPC grants'; end if;
    if has_any_column_privilege(actor,'public.leads','select,insert,update')
       or has_any_column_privilege(actor,'public.request_keys','select,insert,update')
       or has_column_privilege(actor,'public.estimates','result_json','select')
       or has_table_privilege(actor,'public.leads','delete') then raise exception 'Private access'; end if;
  end loop;
end;
$$;

set local role service_role;
do $$
declare
  k uuid := gen_random_uuid();
  c text := '{"email":" TEST@example.org ","purpose":"price_alert","consent":"price_alert"}';
  s text := '{"snapshot_version":1,"engine_version":"v1","catalog_version":"fixture",
    "evaluation_date":"2026-12-17","rows_json":[{}],"result_json":{"status":"estimated","results":[{}],
    "subtotal":null,"total":{"priced":1,"commitment":{"hypothetical":true},
    "baseline":{"peak":"9007199254740993.000000000001","offPeak":"0.000000000001"}}}}';
  i int;
begin
  for i in 1..2 loop
    if public.capture_lead(k,repeat('a',64),repeat('b',64),repeat('c',64),c,s) <> 'accepted'
      then raise exception 'Replay failed'; end if;
  end loop;
  if public.capture_lead(k,repeat('a',64),repeat('e',64),repeat('d',64),c,s) <> 'conflict'
    then raise exception 'Conflict missed'; end if;
  if public.capture_lead(gen_random_uuid(),repeat('a',64),repeat('b',64),repeat('d',64),
      replace(c,' TEST@example.org ','test@example.org'),s) <> 'accepted'
    then raise exception 'Duplicate disclosed'; end if;
  c := replace(c,'price_alert','meterline');
  for i in 1..2 loop
    perform public.capture_lead(gen_random_uuid(),repeat('a',64),repeat('b',64),repeat(i::text,64),c,s);
  end loop;
  begin
    perform public.capture_lead(gen_random_uuid(),repeat('a',64),repeat('b',64),repeat('f',64),
      replace(c,' TEST@example.org ','invalid'),s);
    raise exception 'Expected lead constraint violation';
  exception when check_violation then null;
  end;
end;
$$;
reset role;
do $$
begin
  if (select count(*) from public.leads) <> 3 or (select count(*) from public.estimates) <> 3
    or (select count(*) from public.request_keys) <> 4
    or (select count(*) from public.leads where purpose='price_alert') <> 1
    or exists (select from public.request_keys where status <> 'completed')
    or exists (select from public.leads where email <> 'test@example.org' or estimate_id is null
      or email_status <> 'not_requested' or consent_version <> purpose || '-v1'
      or estimated_min_usd is distinct from 0.000000000001
      or estimated_max_usd is distinct from 9007199254740993.000000000001)
    then raise exception 'Lead persistence, privacy or rollback failure'; end if;
end;
$$;
rollback;
