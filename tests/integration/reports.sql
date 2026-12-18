-- Disposable database, as migration owner, after all four migrations.
begin;
do $$
declare
  actor text;
  fn regprocedure;
  k uuid := gen_random_uuid();
  owner_key text := repeat('a',64);
  email text := 'private@example.org';
  totals jsonb := '{"priced":1,"baseline":{"offPeak":"10","peak":"10"},
    "optimized":{"offPeak":"5","peak":"5"},"withCommitment":{"offPeak":"4","peak":"4"}}';
  preview text := jsonb_build_object('version',1,'catalogVersion','v','engineVersion','e',
    'evaluationDate',current_date,'totals',totals,'workloads','[{}]'::jsonb)::text;
  hash text := encode(sha256(convert_to(preview,'UTF8')),'hex');
  snap text := jsonb_build_object('snapshot_version',1,'catalog_version','v','engine_version','e',
    'evaluation_date',current_date,'rows_json','[{"name":"SECRET"}]'::jsonb,
    'result_json',jsonb_build_object('status','estimated','results','[{}]'::jsonb,
    'total',totals || jsonb_build_object('commitment',jsonb_build_object('final',totals->'withCommitment'))))::text;
  eid uuid;
  result jsonb;
  link text;
begin
  foreach actor in array array['anon','authenticated','service_role'] loop
    foreach fn in array array['public.save_estimate(uuid,text,text,text,text)'::regprocedure,
        'public.publish_report(uuid,text,uuid,text,boolean,text,boolean)'::regprocedure,
        'public.read_report(text)'::regprocedure,'public.revoke_report(uuid,text)'::regprocedure] loop
      if has_function_privilege(actor,fn,'execute') <> (actor='service_role')
        or has_any_column_privilege(actor,'public.public_reports','select,insert,update')
        or has_column_privilege(actor,'public.estimates','preview_text','select')
        then raise exception 'Report ACL'; end if;
    end loop;
  end loop;
  set local role service_role;
  eid := (public.save_estimate(k,owner_key,hash,snap,preview)->>'id')::uuid;
  if eid is null or public.save_estimate(k,owner_key,hash,snap,preview)->>'code' <> 'conflict'
    then raise exception 'Duplicate estimate'; end if;
  if public.publish_report(eid,hash,k,hash,true,null,false)->>'code' <> 'unauthorized'
    or public.publish_report(eid,owner_key,k,owner_key,true,null,false)->>'code' <> 'stale_preview'
    or public.publish_report(eid,owner_key,k,hash,false,null,false)->>'code' <> 'invalid_consent'
    or public.publish_report(eid,owner_key,k,hash,true,email,false)->>'code' <> 'invalid_consent'
    then raise exception 'Authorization'; end if;
  begin
    perform public.publish_report(eid,owner_key,k,hash,true,'bad',true);
    raise exception 'Lead should fail';
  exception when check_violation then null; end;
  reset role;
  begin
    update public.estimates set rows_json='[{}]' where id=eid;
    raise exception 'Unexpected edit';
  exception when raise_exception then
    if sqlerrm <> 'Create a new estimate to change a saved calculation' then raise; end if;
  end;
  if exists(select from public.public_reports) or exists(select from public.request_keys where route='reports')
    then raise exception 'Rollback'; end if;
  set local role service_role;
  result := public.publish_report(eid,owner_key,k,hash,true,email,true);
  link := result->>'slug';
  if link is null or link !~ '^([0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}){2}$' or result->>'created' <> 'true'
    or result->>'emailStatus' is distinct from 'pending'
    or public.read_report(link) is distinct from jsonb_build_object('snapshot',preview::jsonb,'digest',hash)
    or public.publish_report(eid,owner_key,k,hash,true,email,true)->>'slug' <> link
    or public.publish_report(eid,owner_key,gen_random_uuid(),hash,true,email,true)->>'lead' <> result->>'lead'
    or public.publish_report(eid,owner_key,k,hash,true,null,false)->>'code' <> 'conflict'
    or public.revoke_report(eid,hash)->>'code' <> 'unauthorized' then raise exception 'Replay'; end if;
  reset role;
  if (select count(*) from public.leads where estimate_id=eid and report_slug=link and
      email_preview_digest=hash and email_status='pending' and purpose='save_report') <> 1
    then raise exception 'Association'; end if;
  update public.public_reports set created_at=now()-interval '2 days', expires_at=now()-interval '1 day';
  if public.read_report(link) is not null then raise exception 'Expired'; end if;
  update public.public_reports set expires_at=now()+interval '1 day';
  set local role service_role;
  if public.revoke_report(eid,owner_key)->>'code' <> 'revoked' or public.read_report(link) is not null
    or public.publish_report(eid,owner_key,k,hash,true,email,true)->>'code' <> 'gone'
    or public.claim_report_email((result->>'lead')::uuid)->>'status' <> 'pending'
    then raise exception 'Revocation'; end if;
  reset role;
  update public.estimates set created_at=now()-interval '2 days', expires_at=now()-interval '1 day';
  if public.publish_report(eid,owner_key,k,hash,true,email,true)->>'code' <> 'expired'
    then raise exception 'Expired estimate'; end if;
end;
$$;
rollback;
