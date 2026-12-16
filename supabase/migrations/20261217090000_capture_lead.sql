begin;
create function public.capture_lead(
  p_request uuid, p_session text, p_payload text, p_owner text,
  p_contact text, p_snapshot text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  c jsonb := p_contact::jsonb;
  s jsonb := p_snapshot::jsonb;
  purpose_name text := c->>'purpose';
  address text := lower(btrim(c->>'email'));
  off_peak text := s #>> '{result_json,total,baseline,offPeak}';
  peak text := s #>> '{result_json,total,baseline,peak}';
  estimate uuid;
  lead uuid;
  previous public.request_keys%rowtype;
begin
  -- Only the trusted server can provide the engine snapshot. Check its
  -- envelope and monetary strings again before any numeric conversion.
  if (p_request is not null and p_session ~ '^[0-9a-f]{64}$'
      and p_payload ~ '^[0-9a-f]{64}$' and p_owner ~ '^[0-9a-f]{64}$'
      and jsonb_typeof(c) = 'object'
      and c - array['purpose','consent','email','company','role','spendBand'] = '{}'::jsonb
      and purpose_name in ('meterline','price_alert') and c->>'consent' = purpose_name
      and length(address) between 3 and 254
      and s->'snapshot_version' = '1'::jsonb
      and s #> '{result_json,subtotal}' = 'null'::jsonb
      and s #> '{result_json,total,commitment,hypothetical}' = 'true'::jsonb
      and s #> '{result_json,total,priced}' = to_jsonb(jsonb_array_length(s->'rows_json'))
      and jsonb_typeof(s #> '{result_json,total,baseline,offPeak}') = 'string'
      and jsonb_typeof(s #> '{result_json,total,baseline,peak}') = 'string'
      and off_peak ~ '^[0-9]{1,48}([.][0-9]{1,48})?$'
      and peak ~ '^[0-9]{1,48}([.][0-9]{1,48})?$') is not true then
    raise exception 'Invalid lead submission' using errcode = '22023';
  end if;

  -- A concurrent insert waits for the first transaction. On rollback the
  -- waiter can claim the key. On commit inspect it in a fresh statement.
  insert into public.request_keys(session_digest, route, request_id, payload_digest, expires_at)
    values (p_session, 'leads', p_request, p_payload, now() + interval '24 hours')
    on conflict do nothing;
  if not found then
    select * into strict previous from public.request_keys
      where session_digest = p_session and route = 'leads' and request_id = p_request for update;
    if previous.payload_digest <> p_payload or previous.status <> 'completed' then
      return 'conflict';
    end if;
    return 'accepted';
  end if;

  insert into public.estimates(owner_digest, catalog_version, engine_version, evaluation_date,
                               rows_json, result_json, expires_at)
    values (p_owner, s->>'catalog_version', s->>'engine_version', (s->>'evaluation_date')::date,
            s->'rows_json', s->'result_json', now() + interval '24 hours')
    returning id into estimate;

  insert into public.leads(estimate_id, email, company, role, spend_band,
                           estimated_min_usd, estimated_max_usd, purpose, consent_at, consent_version)
    values (estimate, address, c->>'company', c->>'role', c->>'spendBand',
            least(off_peak::numeric, peak::numeric), greatest(off_peak::numeric, peak::numeric),
            purpose_name, now(), purpose_name || '-v1')
    on conflict (lower(btrim(email))) where purpose = 'price_alert' and status = 'active'
      do nothing returning id into lead;
  if lead is null then
    -- Never link this request to someone else's registration.
    delete from public.estimates where id = estimate;
  end if;
  update public.request_keys set status = 'completed', resource_id = lead::text
    where session_digest = p_session and route = 'leads' and request_id = p_request;
  return 'accepted';
end;
$$;

revoke all on function public.capture_lead(uuid,text,text,text,text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.capture_lead(uuid,text,text,text,text,text) to service_role;
commit;
