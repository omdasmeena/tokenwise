-- Disposable empty database after all migrations. Run as migration owner.
begin;
do $$
declare
  actor text;
  fn text;
  e uuid;
  s text;
  t jsonb := '{"priced":1,"baseline":{"peak":"1","offPeak":"1"},
    "optimized":{"peak":"1","offPeak":"1"},"withCommitment":{"peak":"0.8","offPeak":"0.8"}}';
  id uuid;
  d uuid;
  result jsonb;
  provider uuid := gen_random_uuid();
begin
  foreach actor in array array['anon','authenticated','service_role'] loop
    foreach fn in array array['public.claim_report_email(uuid)','public.finish_report_email(uuid,text,uuid)'] loop
      if has_function_privilege(actor,fn,'execute') <> (actor='service_role')
        or has_any_column_privilege(actor,'public.leads','select,update,insert')
        then raise exception 'Unexpected email permissions'; end if;
    end loop;
  end loop;
  insert into public.estimates(owner_digest,catalog_version,engine_version,evaluation_date,rows_json,result_json,expires_at)
    values(repeat('a',64),'catalog','engine',current_date,'[{}]',
      jsonb_build_object('status','estimated','results','[{}]'::jsonb,'total',
        t || jsonb_build_object('commitment',jsonb_build_object('final',t->'withCommitment'))),now()+interval '1 day')
    returning estimates.id into e;
  insert into public.public_reports(estimate_id,preview_digest,public_json,expires_at)
    values(e,repeat('b',64),jsonb_build_object('version',1,'catalogVersion','catalog','engineVersion','engine',
      'evaluationDate',current_date,'workloads','[{}]'::jsonb,'totals',t),now()+interval '1 day') returning slug into s;
  insert into public.leads(estimate_id,email,purpose,consent_at,consent_version,email_status,email_preview_digest)
    values(e,'fixture@example.org','save_report',now(),'wrong','pending',repeat('b',64)) returning leads.id into id;
  if public.claim_report_email(id)->>'status' <> 'not_requested' then raise exception 'Consent'; end if;
  update public.leads set consent_version='save_report-email-v1';
  if public.claim_report_email(id)->>'status' <> 'pending' then raise exception 'No link'; end if;
  update public.leads set report_slug=s,email_preview_digest=repeat('c',64);
  if public.claim_report_email(id)->>'status' <> 'pending' then raise exception 'Wrong preview'; end if;
  update public.leads set email_preview_digest=repeat('b',64);
  update public.public_reports set revoked_at=now();
  if public.claim_report_email(id)->>'status' <> 'pending' then raise exception 'Revoked'; end if;
  update public.public_reports set revoked_at=null;
  begin
    update public.leads set email_status='accepted';
    raise exception 'Invalid status accepted';
  exception when check_violation then null; end;
  begin
    perform public.claim_report_email(id);
    raise exception 'rollback' using errcode='P0011';
  exception when sqlstate 'P0011' then null; end;
  set local role service_role;
  result := public.claim_report_email(id);
  d := (result->>'dispatch')::uuid;
  if d is null or public.claim_report_email(id) <> '{"status":"sending"}'::jsonb
    or public.finish_report_email(d,'accepted',null) then raise exception 'Claim'; end if;
  reset role;
  begin
    insert into public.leads(email,purpose,consent_at,consent_version,email_status,email_preview_digest,
      email_updated_at,email_dispatch_id) values('two@example.org','save_report',now(),'save_report-email-v1',
      'sending',repeat('c',64),now(),d);
    raise exception 'Duplicate dispatch';
  exception when unique_violation then null; end;
  foreach actor in array array['unknown','failed'] loop
    begin
      if not public.finish_report_email(d,actor,null)
        or public.claim_report_email(id) <> jsonb_build_object('status',actor)
        or public.finish_report_email(d,'accepted',provider) then raise exception 'Unsafe retry'; end if;
      raise exception 'rollback' using errcode='P0011';
    exception when sqlstate 'P0011' then null; end;
  end loop;
  set local role service_role;
  if not public.finish_report_email(d,'accepted',provider)
    or not public.finish_report_email(d,'accepted',provider)
    or public.finish_report_email(d,'failed',null)
    or public.claim_report_email(id) <> '{"status":"accepted"}'::jsonb then raise exception 'Finalize'; end if;
  reset role;
  if (select count(*) from public.leads where email_provider_id=provider) <> 1
    then raise exception 'Missing lead'; end if;
end;
$$;
rollback;
