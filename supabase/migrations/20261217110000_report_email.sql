begin;
alter table public.leads
  add column email_preview_digest text check (email_preview_digest ~ '^[0-9a-f]{64}$'),
  add column email_dispatch_id uuid unique,
  add column email_provider_id uuid unique,
  add constraint email_dispatch_state check (
    (email_status = 'accepted') = (email_provider_id is not null)
    and (email_status in ('sending','accepted','unknown','failed')) = (email_dispatch_id is not null)
    and (email_dispatch_id is null or
      (purpose = 'save_report' and email_updated_at is not null and email_preview_digest is not null))
  );

-- Task 25 must reuse the original lead on repeated saves of a published report.
create unique index one_email_per_report on public.leads(report_slug)
  where report_slug is not null and email_status <> 'not_requested';

create function public.claim_report_email(p_lead uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  l public.leads%rowtype;
  snapshot jsonb;
begin
  select * into l from public.leads where id = p_lead for update;
  if not found or l.purpose <> 'save_report' or l.status <> 'active'
     or l.consent_version <> 'save_report-email-v1' or l.consent_at > now()
     or l.email_preview_digest is null then
    return '{"status":"not_requested"}'::jsonb;
  end if;
  if l.email_status <> 'pending' then
    return jsonb_build_object('status', l.email_status);
  end if;

  -- Bind the exact consented projection to the same private estimate.
  select r.public_json into snapshot
    from public.public_reports r join public.estimates e on e.id = r.estimate_id
    where r.slug = l.report_slug and r.estimate_id = l.estimate_id
      and r.preview_digest = l.email_preview_digest
      and r.revoked_at is null and r.expires_at > clock_timestamp()
      and e.expires_at > clock_timestamp()
      and r.public_json->>'catalogVersion' = e.catalog_version
      and r.public_json->>'engineVersion' = e.engine_version
      and r.public_json->>'evaluationDate' = to_char(e.evaluation_date, 'YYYY-MM-DD')
      and jsonb_array_length(r.public_json->'workloads') = jsonb_array_length(e.rows_json)
      and r.public_json->'totals' @> jsonb_build_object(
        'priced', coalesce(e.result_json->'total'->'priced', e.result_json->'subtotal'->'priced'),
        'baseline', coalesce(e.result_json->'total'->'baseline', e.result_json->'subtotal'->'baseline'),
        'optimized', coalesce(e.result_json->'total'->'optimized', e.result_json->'subtotal'->'optimized'),
        'withCommitment', coalesce(e.result_json #> '{total,commitment,final}', e.result_json #> '{subtotal,commitment,final}'))
    for share of r,e;
  if not found then return '{"status":"pending"}'::jsonb; end if;

  update public.leads set email_status = 'sending', email_updated_at = clock_timestamp(),
    email_dispatch_id = gen_random_uuid() where id = p_lead returning * into l;
  return jsonb_build_object('status','claimed','dispatch',l.email_dispatch_id,
    'recipient',l.email,'slug',l.report_slug,'snapshot',snapshot);
end;
$$;

create function public.finish_report_email(p_dispatch uuid, p_status text, p_provider uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if p_status is null or p_status not in ('accepted','failed','unknown')
    or (p_status = 'accepted') <> (p_provider is not null) then return false; end if;
  update public.leads set email_status = p_status, email_provider_id = p_provider,
    email_updated_at = clock_timestamp()
    where email_dispatch_id = p_dispatch and email_status = 'sending';
  return found or exists (select from public.leads where email_dispatch_id = p_dispatch
    and email_status = p_status and email_provider_id is not distinct from p_provider);
end;
$$;

revoke all on function public.claim_report_email(uuid), public.finish_report_email(uuid,text,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_report_email(uuid), public.finish_report_email(uuid,text,uuid)
  to service_role;
commit;
