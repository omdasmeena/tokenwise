-- Apply as a single migration on a new Supabase project.
create table public.estimates (
  id uuid primary key default gen_random_uuid(),
  owner_digest text not null unique check (owner_digest ~ '^[a-f0-9]{64}$'),
  snapshot_version smallint not null default 1 check (snapshot_version = 1),
  catalog_version text not null check (length(catalog_version) between 1 and 64),
  engine_version text not null check (length(engine_version) between 1 and 64),
  evaluation_date date not null check (isfinite(evaluation_date)),
  rows_json jsonb not null check (jsonb_typeof(rows_json) = 'array'
    and jsonb_array_length(rows_json) between 1 and 20),
  result_json jsonb not null check (result_json @> '{"status":"estimated"}'
    and result_json ? 'results' and jsonb_typeof(result_json->'results') = 'array'
    and jsonb_array_length(result_json->'results') = jsonb_array_length(rows_json)),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at > created_at)
);
create index estimates_expiry on public.estimates (expires_at);

-- Two independent UUIDv4 values supply 244 random bits without an extension.
create table public.public_reports (
  slug text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    check (slug ~ '^[a-f0-9]{64}$'),
  estimate_id uuid unique references public.estimates(id) on delete set null,
  preview_digest text not null check (preview_digest ~ '^[a-f0-9]{64}$'),
  snapshot_version smallint not null default 1 check (snapshot_version = 1),
  public_json jsonb not null check (
    jsonb_typeof(public_json) = 'object'
    and public_json ?& array['version','catalogVersion','engineVersion','evaluationDate','workloads','totals']
    and public_json - array['version','catalogVersion','engineVersion','evaluationDate','workloads','totals'] = '{}'::jsonb
    and public_json->'version' = '1'::jsonb
    and jsonb_typeof(public_json->'workloads') = 'array'
    and jsonb_array_length(public_json->'workloads') between 1 and 20
    and jsonb_typeof(public_json->'totals') = 'object'
  ),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at > created_at),
  revoked_at timestamptz check (revoked_at >= created_at)
);
create index public_reports_expiry on public.public_reports (expires_at);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid references public.estimates(id) on delete set null,
  report_slug text references public.public_reports(slug) on delete set null,
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  company text check (length(company) between 1 and 150),
  role text check (length(role) between 1 and 100),
  spend_band text check (length(spend_band) between 1 and 64),
  -- Omit both bounds when a complete estimate is unavailable.
  estimated_min_usd numeric,
  estimated_max_usd numeric,
  check ((estimated_min_usd is null and estimated_max_usd is null) or
    (estimated_min_usd is not null and estimated_max_usd is not null
     and estimated_min_usd >= 0 and estimated_max_usd >= estimated_min_usd
     and estimated_max_usd < 'Infinity'::numeric)),
  purpose text not null check (purpose in ('save_report','meterline','price_alert')),
  check (report_slug is null or purpose = 'save_report'),
  consent_at timestamptz not null check (isfinite(consent_at)),
  consent_version text not null check (length(btrim(consent_version)) between 1 and 64),
  status text not null default 'active' check (status in ('active','closed','withdrawn')),
  email_status text not null default 'not_requested'
    check (email_status in ('not_requested','pending','sending','accepted','failed','unknown')),
  email_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index leads_estimate on public.leads (estimate_id);
create index leads_report on public.leads (report_slug);
create unique index leads_active_alert on public.leads (lower(btrim(email)))
  where purpose = 'price_alert' and status = 'active';

create table public.request_keys (
  session_digest text not null check (session_digest ~ '^[a-f0-9]{64}$'),
  route text not null check (route in ('estimates','reports','leads')),
  request_id uuid not null,
  payload_digest text not null check (payload_digest ~ '^[a-f0-9]{64}$'),
  resource_id text check (length(resource_id) between 1 and 64),
  status text not null default 'pending' check (status in ('pending','completed','failed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at > created_at),
  primary key (session_digest, route, request_id)
);
create index request_keys_expiry on public.request_keys (expires_at);

create table public.budget_days (
  utc_day date primary key check (isfinite(utc_day)),
  reserved_micro_usd bigint not null default 0 check (reserved_micro_usd between 0 and 5000000),
  settled_micro_usd bigint not null default 0 check (settled_micro_usd between 0 and 5000000),
  check (reserved_micro_usd + settled_micro_usd <= 5000000),
  created_at timestamptz not null default now()
);

create table public.intake_reservations (
  request_id uuid primary key,
  utc_day date not null references public.budget_days(utc_day),
  maximum_micro_usd bigint not null check (maximum_micro_usd between 1 and 5000000),
  charged_micro_usd bigint check (charged_micro_usd between 0 and maximum_micro_usd),
  status text not null default 'reserved',
  created_at timestamptz not null default now(),
  dispatched_at timestamptz,
  closed_at timestamptz,
  check (dispatched_at is null or (isfinite(dispatched_at) and dispatched_at >= created_at
    and (dispatched_at at time zone 'UTC')::date = utc_day)),
  check (closed_at is null or (isfinite(closed_at) and closed_at >= coalesce(dispatched_at, created_at))),
  check (
    (status = 'reserved' and dispatched_at is null and closed_at is null and charged_micro_usd is null) or
    (status = 'dispatched' and dispatched_at is not null and closed_at is null and charged_micro_usd is null) or
    (status = 'settled' and dispatched_at is not null and closed_at is not null and charged_micro_usd is not null) or
    (status = 'released' and dispatched_at is null and closed_at is not null and charged_micro_usd is null)
  )
);
create index intake_reservations_day_status on public.intake_reservations (utc_day, status);

-- No client policies, grants to browser roles, RPCs or changes to unrelated objects.
alter table public.estimates enable row level security;
alter table public.public_reports enable row level security;
alter table public.leads enable row level security;
alter table public.request_keys enable row level security;
alter table public.budget_days enable row level security;
alter table public.intake_reservations enable row level security;

revoke all privileges on table public.estimates, public.public_reports, public.leads,
  public.request_keys, public.budget_days, public.intake_reservations
  from public, anon, authenticated, service_role;

-- Only the server connectivity probe is wired today. Grant future operations explicitly.
grant usage on schema public to service_role;
grant select (id) on public.estimates to service_role;
