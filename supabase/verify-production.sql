-- Run as an authorized operator in Supabase SQL Editor. No RPC invocation or customer rows.
begin transaction read only;

-- Expect seven tables, RLS true and no policies.
with expected(name) as (values ('estimates'), ('public_reports'), ('leads'), ('request_keys'),
  ('budget_days'), ('intake_reservations'), ('intake_control'))
select e.name, c.oid is not null as present, c.relrowsecurity as rls_enabled,
  (select count(*) from pg_policy p where p.polrelid = c.oid) as policies
from expected e left join pg_class c on c.oid = to_regclass('public.' || e.name)
order by e.name;

-- Effective table and column rights, including inherited and PUBLIC grants.
-- Expect only service_role SELECT on estimates.id.
with app as (
  select oid, relname from pg_class where relnamespace = 'public'::regnamespace
    and relname in ('estimates','public_reports','leads','request_keys',
                    'budget_days','intake_reservations','intake_control')
), roles(r) as (values ('anon'), ('authenticated'), ('service_role'))
select r, relname, '*' as scope, priv from app cross join roles
cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) priv
where has_table_privilege(r, oid, priv)
union all
select r, relname, attname::text, priv from app join pg_attribute a on a.attrelid = app.oid
cross join roles cross join unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) priv
where attnum > 0 and not attisdropped and has_column_privilege(r, app.oid, attnum, priv)
order by 1,2,3,4;

-- Expect one signature per name. No anon or authenticated execution.
-- service_role executes the ten RPCs, never the trigger helper.
with expected(name) as (values ('capture_lead'), ('claim_report_email'), ('finish_report_email'),
  ('save_estimate'), ('publish_report'), ('publish_managed_report'), ('read_report'),
  ('revoke_report'), ('revoke_by_code'), ('intake_budget'), ('prevent_estimate_edit'))
select e.name, p.oid::regprocedure as signature, p.prosecdef as security_definer,
  p.proconfig as settings, has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_exec,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_exec
from expected e left join pg_proc p on p.pronamespace = 'public'::regnamespace and p.proname = e.name
order by e.name, signature;

-- Expect one control row. Investigate any stop, invariant failure or open balance.
select count(*) as control_rows, count(stopped_at) as stopped from public.intake_control;
select utc_day, status, count(*) as open_requests, sum(maximum_micro_usd) as held_micro_usd,
  min(created_at) as oldest from public.intake_reservations
where status in ('reserved','dispatched') group by utc_day,status order by utc_day;
select count(*) as invariant_failures from public.intake_reservations where invariant_failed;
select utc_day, reserved_micro_usd, settled_micro_usd from public.budget_days
where reserved_micro_usd <> 0 or utc_day = (now() at time zone 'UTC')::date order by utc_day;

rollback;
