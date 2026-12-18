begin;

-- A null digest denotes a legacy publication. Never derive a capability
-- from a public slug or from a digest readable by the database.
alter table public.public_reports add column revocation_digest text
  check (revocation_digest ~ '^[0-9a-f]{64}$');

create function public.publish_managed_report(p_id uuid, p_owner text, p_request uuid,
  p_digest text, p_share boolean, p_email text, p_email_consent boolean, p_revocation text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  existing text;
begin
  if p_revocation is null or p_revocation !~ '^[a-f0-9]{64}$' then
    return '{"code":"invalid_consent"}';
  end if;
  -- Reuse the existing authorization, row locks, consent and email transaction.
  result := public.publish_report(p_id,p_owner,p_request,p_digest,p_share,p_email,p_email_consent);
  if result->>'code' is distinct from 'published' then return result; end if;
  if (result->>'created')::boolean then
    update public.public_reports set revocation_digest=p_revocation
      where slug=result->>'slug' and estimate_id=p_id and revocation_digest is null;
    if not found then raise exception 'Cannot bind management credential'; end if;
  end if;
  select revocation_digest into strict existing from public.public_reports
    where slug=result->>'slug' and estimate_id=p_id;
  if existing is not null and existing <> p_revocation then
    raise exception 'Management credential mismatch';
  end if;
  return result || jsonb_build_object('managed',existing is not null);
end;
$$;

create function public.revoke_by_code(p_slug text, p_revocation text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  report public.public_reports%rowtype;
begin
  select * into report from public.public_reports
    where slug=p_slug and revocation_digest=p_revocation for update;
  if not found or report.expires_at <= clock_timestamp() then
    return '{"code":"unauthorized"}';
  end if;
  if report.revoked_at is null then
    update public.public_reports set revoked_at=clock_timestamp() where slug=p_slug;
  end if;
  return '{"code":"revoked"}';
end;
$$;

revoke all on function public.publish_managed_report(uuid,text,uuid,text,boolean,text,boolean,text),
  public.revoke_by_code(text,text) from public,anon,authenticated,service_role;
grant execute on function public.publish_managed_report(uuid,text,uuid,text,boolean,text,boolean,text),
  public.revoke_by_code(text,text) to service_role;
commit;
