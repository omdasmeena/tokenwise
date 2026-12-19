-- Empty disposable database with all six migrations, as migration owner.
begin;
do $$
declare
  fn regprocedure;
  actor text;
  owner_key text := repeat('a',64);
  proof text := repeat('c',64);
  k uuid := gen_random_uuid();
  totals jsonb := '{"priced":1,"baseline":{"offPeak":"10","peak":"20"},
    "optimized":{"offPeak":"5","peak":"10"},"withCommitment":{"offPeak":"4","peak":"8"}}';
  preview text := jsonb_build_object('version',1,'catalogVersion','v','engineVersion','e',
    'evaluationDate',current_date,'totals',totals,'workloads','[{},{}]'::jsonb)::text;
  hash text := encode(sha256(convert_to(preview,'UTF8')),'hex');
  snap text := jsonb_build_object('snapshot_version',1,'catalog_version','v','engine_version','e',
    'evaluation_date',current_date,'rows_json','[{},{}]'::jsonb,
    'result_json',jsonb_build_object('status','estimated','results','[{},{}]'::jsonb,'total',null,
    'subtotal',totals || jsonb_build_object('commitment',jsonb_build_object('final',totals->'withCommitment'))))::text;
  eid uuid;
  link text;
  lid uuid;
  result jsonb;
  legacy text;
begin
  if exists (select from pg_proc where pronamespace='public'::regnamespace and prosecdef
    and not coalesce(proconfig @> array['search_path=""'], false))
    then raise exception 'Unsafe definer search path'; end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
    for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and prosecdef loop
      if has_function_privilege(actor,fn,'execute') <> (actor='service_role') then raise exception 'RPC ACL'; end if;
    end loop;
    if has_column_privilege(actor,'public.public_reports','revocation_digest','select,insert,update')
      then raise exception 'Credential ACL'; end if;
  end loop;
  set local role service_role;
  eid := (public.save_estimate(k,owner_key,hash,snap,preview)->>'id')::uuid;
  legacy := public.publish_report(eid,owner_key,k,hash,true,null,false)->>'slug';
  if public.publish_managed_report(eid,owner_key,k,hash,true,null,false,proof)->>'managed' is distinct from 'false'
    or public.revoke_by_code(legacy,proof)->>'code' <> 'unauthorized'
    or public.revoke_report(eid,owner_key)->>'code' <> 'revoked' then raise exception 'Legacy'; end if;
  owner_key := repeat('b',64);
  k := gen_random_uuid();
  eid := (public.save_estimate(k,owner_key,hash,snap,preview)->>'id')::uuid;
  begin
    perform public.publish_managed_report(eid,owner_key,k,hash,true,'bad',true,proof);
    raise exception 'Expected failed lead';
  exception when check_violation then null; end;
  result := public.publish_managed_report(eid,owner_key,k,hash,true,'test@example.org',true,proof);
  link := result->>'slug';
  lid := (result->>'lead')::uuid;
  if result->>'managed' is distinct from 'true' or result->>'created' <> 'true'
    or public.publish_managed_report(eid,owner_key,k,hash,true,'test@example.org',true,proof)->>'slug' <> link
    or public.read_report(link) is distinct from jsonb_build_object('snapshot',preview::jsonb,'digest',hash)
    or public.claim_report_email(lid)->>'status' is distinct from 'claimed' then raise exception 'Publication'; end if;
  begin
    perform public.publish_managed_report(eid,owner_key,k,hash,true,'test@example.org',true,hash);
    raise exception 'Credential replaced';
  exception when raise_exception then
    if sqlerrm <> 'Management credential mismatch' then raise; end if;
  end;
  reset role;
  if not exists(select from public.leads where id=lid and estimated_min_usd is null and estimated_max_usd is null)
    then raise exception 'Partial bounds'; end if;
  update public.estimates set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=eid;
  if public.revoke_report(eid,owner_key)->>'code' <> 'unauthorized' then raise exception 'Expired owner'; end if;
  delete from public.estimates where id=eid;
  set local role service_role;
  if public.revoke_by_code(link,hash)->>'code' <> 'unauthorized' or public.read_report(link) is null
    or public.revoke_by_code(link,proof)->>'code' <> 'revoked' or public.read_report(link) is not null
    or public.revoke_by_code(link,proof)->>'code' <> 'revoked' then raise exception 'Durability'; end if;
  reset role;
  update public.public_reports set created_at=now()-interval '91 days',expires_at=now()-interval '1 day' where slug=link;
  if public.revoke_by_code(link,proof)->>'code' <> 'unauthorized' then raise exception 'Expiry'; end if;
end;
$$;
rollback;
