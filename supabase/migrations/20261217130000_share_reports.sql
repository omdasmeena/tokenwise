begin;
-- Preserve the exact validated bytes, independent of jsonb key ordering.
alter table public.estimates add column preview_text text
  check (preview_text is null or octet_length(preview_text) between 2 and 65536);
alter table public.public_reports
  add column share_consent_version text,
  add column share_consent_at timestamptz,
  add column publication_digest text check (publication_digest ~ '^[a-f0-9]{64}$');

-- A changed calculation requires a new estimate and fresh sharing consent.
create function public.prevent_estimate_edit() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'Create a new estimate to change a saved calculation';
end;
$$;
revoke all on function public.prevent_estimate_edit() from public,anon,authenticated,service_role;
create trigger immutable_estimate before update of owner_digest, snapshot_version,
  catalog_version, engine_version, evaluation_date, rows_json, result_json, preview_text
  on public.estimates for each row execute function public.prevent_estimate_edit();

create function public.save_estimate(p_request uuid, p_owner text, p_payload text,
  p_snapshot text, p_preview text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  s jsonb := p_snapshot::jsonb;
  v jsonb := p_preview::jsonb;
  summary jsonb := coalesce(nullif(s #> '{result_json,total}', 'null'), s #> '{result_json,subtotal}');
  eid uuid;
begin
  if (s->'snapshot_version' = '1'::jsonb and v->'version' = '1'::jsonb
    and v->>'catalogVersion' = s->>'catalog_version'
    and v->>'engineVersion' = s->>'engine_version'
    and v->>'evaluationDate' = s->>'evaluation_date'
    and jsonb_array_length(v->'workloads') = jsonb_array_length(s->'rows_json')
    and v #> '{totals,priced}' = summary->'priced'
    and v #> '{totals,baseline}' = summary->'baseline'
    and v #> '{totals,optimized}' = summary->'optimized'
    and v #> '{totals,withCommitment}' = summary #> '{commitment,final}') is not true then
    raise exception 'Invalid snapshot';
  end if;
  -- Never return an earlier owner's token to a caller replaying a request UUID.
  insert into public.request_keys(session_digest,route,request_id,payload_digest,expires_at)
    values(encode(sha256(convert_to('estimate:' || p_request::text,'UTF8')),'hex'),
      'estimates',p_request,p_payload,now()+interval '24 hours') on conflict do nothing;
  if not found then return '{"code":"conflict"}'; end if;
  insert into public.estimates(owner_digest,catalog_version,engine_version,evaluation_date,
    rows_json,result_json,expires_at,preview_text)
    values(p_owner,s->>'catalog_version',s->>'engine_version',(s->>'evaluation_date')::date,
      s->'rows_json',s->'result_json',now()+interval '24 hours',p_preview)
    returning id into eid;
  update public.request_keys set status='completed',resource_id=eid::text
    where route='estimates' and request_id=p_request
      and session_digest=encode(sha256(convert_to('estimate:' || p_request::text,'UTF8')),'hex');
  return jsonb_build_object('code','saved','id',eid);
end;
$$;

create function public.publish_report(p_id uuid, p_owner text, p_request uuid,
  p_digest text, p_share boolean, p_email text, p_email_consent boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  e public.estimates%rowtype;
  r public.public_reports%rowtype;
  lid uuid;
  delivery text;
  payload text;
  created boolean := false;
  summary jsonb;
begin
  if p_share is not true or p_email_consent is distinct from (p_email is not null)
    or p_request is null then return '{"code":"invalid_consent"}'; end if;
  select * into e from public.estimates where id=p_id and owner_digest=p_owner for update;
  if not found or e.preview_text is null then return '{"code":"unauthorized"}'; end if;
  if e.expires_at <= clock_timestamp() then return '{"code":"expired"}'; end if;
  if p_digest is distinct from encode(sha256(convert_to(e.preview_text,'UTF8')),'hex')
    then return '{"code":"stale_preview"}'; end if;
  payload := encode(sha256(convert_to(jsonb_build_array(p_id,p_digest,p_share,p_email,p_email_consent)::text,'UTF8')),'hex');
  select * into r from public.public_reports where estimate_id=e.id for update;
  if found then
    if r.revoked_at is not null or r.expires_at <= clock_timestamp() then return '{"code":"gone"}'; end if;
    if r.publication_digest is distinct from payload or r.public_json <> e.preview_text::jsonb
      then return '{"code":"conflict"}'; end if;
  end if;
  insert into public.request_keys(session_digest,route,request_id,payload_digest,expires_at)
    values(p_owner,'reports',p_request,payload,e.expires_at) on conflict do nothing;
  if not found and not exists (select from public.request_keys where session_digest=p_owner
    and route='reports' and request_id=p_request and payload_digest=payload
    and status='completed' and resource_id=r.slug) then return '{"code":"conflict"}'; end if;

  if r.slug is null then
    insert into public.public_reports(estimate_id,preview_digest,public_json,expires_at,
      share_consent_version,share_consent_at,publication_digest)
      values(e.id,p_digest,e.preview_text::jsonb,now()+interval '90 days','share-v1',now(),payload)
      returning * into r;
    created := true;
    if p_email_consent then
      summary := e.result_json->'total';
      insert into public.leads(estimate_id,report_slug,email,purpose,consent_at,consent_version,
        email_preview_digest,email_status,estimated_min_usd,estimated_max_usd)
        values(e.id,r.slug,p_email,'save_report',now(),'save_report-email-v1',p_digest,'pending',
          (summary #>> '{baseline,offPeak}')::numeric,(summary #>> '{baseline,peak}')::numeric);
    end if;
  end if;
  update public.request_keys set status='completed',resource_id=r.slug
    where session_digest=p_owner and route='reports' and request_id=p_request;
  if p_email_consent then
    select id,email_status into strict lid,delivery from public.leads where report_slug=r.slug and estimate_id=e.id
      and purpose='save_report' and email_preview_digest=p_digest and email=p_email;
  end if;
  return jsonb_build_object('code','published','created',created,'slug',r.slug,'lead',lid,'emailStatus',delivery);
end;
$$;

create function public.revoke_report(p_id uuid,p_owner text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform from public.estimates where id=p_id and owner_digest=p_owner and expires_at>clock_timestamp() for update;
  if not found then return '{"code":"unauthorized"}'; end if;
  update public.public_reports set revoked_at=coalesce(revoked_at,clock_timestamp()) where estimate_id=p_id;
  if not found then return '{"code":"gone"}'; end if;
  return '{"code":"revoked"}';
end;
$$;

create function public.read_report(p_slug text) returns jsonb
language sql security definer set search_path = ''
as $$
  select jsonb_build_object('snapshot',public_json,'digest',preview_digest)
  from public.public_reports where slug=p_slug and revoked_at is null
    and expires_at>clock_timestamp() and share_consent_version='share-v1' and share_consent_at is not null;
$$;

revoke all on function public.save_estimate(uuid,text,text,text,text),
  public.publish_report(uuid,text,uuid,text,boolean,text,boolean),
  public.revoke_report(uuid,text), public.read_report(text) from public,anon,authenticated,service_role;
grant execute on function public.save_estimate(uuid,text,text,text,text),
  public.publish_report(uuid,text,uuid,text,boolean,text,boolean),
  public.revoke_report(uuid,text), public.read_report(text) to service_role;
commit;
