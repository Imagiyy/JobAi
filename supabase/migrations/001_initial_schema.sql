-- 001_initial_schema.sql
-- Core database tables for Phase 1–2 (sources, sync logs, raw backup, cleaned listings).
-- User account tables (profiles, preferences, bookmarks/tracker, reports) are added in Phase 3.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING where appropriate.

-- Required for gen_random_uuid() (usually enabled by default on Supabase).
create extension if not exists pgcrypto;

-- 1. Job sources registry (one row per pluggable connector or manual source).
create table if not exists public.sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('ats', 'aggregator_api', 'remote_feed', 'manual', 'company_schema')),
  attribution_label text not null,
  attribution_url text check (attribution_url is null or attribution_url ~* '^https?://'),
  preserve_apply_url boolean not null default true,
  is_enabled boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. Health log for every collector run (visible to admin / service_role only).
create table if not exists public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.sources(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'error')),
  fetched_count integer not null default 0,
  inserted_count integer not null default 0,
  updated_count integer not null default 0,
  expired_count integer not null default 0,
  error_message text
);

-- 3. Unmodified source payloads kept ~30 days so we can fix cleaning rules without re-calling APIs.
create table if not exists public.raw_listings (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.sources(id) on delete cascade,
  external_id text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  unique (source_id, external_id)
);

-- 4. Cleaned, normalized job & internship listings shown on the website.
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.sources(id) on delete restrict,
  external_id text not null,

  title text not null,
  company_name text not null,
  -- Plain text summary only (no HTML), preventing XSS and respecting copyright rules.
  summary_plain text not null default '' check (char_length(summary_plain) <= 600),
  apply_url text not null check (apply_url ~* '^https?://'),
  attribution_name text not null,
  attribution_url text check (attribution_url is null or attribution_url ~* '^https?://'),

  employment_type text not null default 'other'
    check (employment_type in (
      'internship', 'full_time', 'part_time', 'freelance',
      'contract', 'apprenticeship', 'graduate_trainee', 'gov_psu', 'other'
    )),
  work_mode text not null default 'unknown'
    check (work_mode in ('remote', 'hybrid', 'onsite', 'unknown')),
  field text,
  industry text,
  experience_level text not null default 'any'
    check (experience_level in ('student', 'fresher', 'junior', 'mid', 'senior', 'any')),
  education_level text not null default 'any'
    check (education_level in ('10th_12th', 'diploma', 'ug', 'pg', 'phd', 'any')),

  city text,
  state text,
  -- Multi-country expansion hooks (India only for v1).
  country_code text not null default 'IN',
  currency text not null default 'INR',

  pay_min numeric,
  pay_max numeric,
  pay_period text check (pay_period is null or pay_period in ('monthly', 'annual', 'hourly', 'project')),
  is_unpaid boolean not null default false,

  -- Optional read-only fields for Gov/PSU postings (e.g. vacancies, official_fee, age_limit_note, ad_number).
  is_gov_psu boolean not null default false,
  gov_meta jsonb,
  deadline date,

  posted_at timestamptz,
  last_seen_at timestamptz not null default now(),
  missing_runs_count integer not null default 0,

  status text not null default 'active' check (status in ('active', 'expired', 'hidden')),
  scam_flag boolean not null default false,
  scam_reason text,
  dedup_key text not null,

  -- Future monetization / origin hooks (unused in v1).
  is_promoted boolean not null default false,
  listing_origin text not null default 'feed'
    check (listing_origin in ('feed', 'curated', 'community_submission', 'employer_direct')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (source_id, external_id)
);

-- Keep updated_at current automatically on row updates.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_listings_updated_at on public.listings;
create trigger trg_listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- Helpful indexes for fast Browse & filter queries on Supabase Free.
create index if not exists idx_listings_active_browse
  on public.listings (status, country_code, posted_at desc nulls last);
create index if not exists idx_listings_employment_type
  on public.listings (employment_type) where status = 'active';
create index if not exists idx_listings_work_mode
  on public.listings (work_mode) where status = 'active';
create index if not exists idx_listings_state
  on public.listings (state) where status = 'active';
create index if not exists idx_listings_is_gov_psu
  on public.listings (is_gov_psu) where status = 'active';
create index if not exists idx_listings_dedup_key
  on public.listings (dedup_key);
create index if not exists idx_listings_deadline
  on public.listings (deadline) where deadline is not null and status = 'active';
create index if not exists idx_raw_listings_fetched_at
  on public.raw_listings (fetched_at);
create index if not exists idx_sync_runs_source_started
  on public.sync_runs (source_id, started_at desc);

-- Seed approved v1 sources (Tier 1 permitted APIs, ATS boards, and manual Gov/PSU curation).
insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('greenhouse', 'Greenhouse ATS Boards', 'ats', 'Company Careers (Greenhouse)', null, false, true),
  ('lever', 'Lever ATS Boards', 'ats', 'Company Careers (Lever)', null, false, true),
  ('ashby', 'Ashby ATS Boards', 'ats', 'Company Careers (Ashby)', null, false, true),
  ('himalayas', 'Himalayas', 'remote_feed', 'Himalayas', 'https://himalayas.app', true, true),
  ('jobicy', 'Jobicy', 'remote_feed', 'Jobicy', 'https://jobicy.com', true, true),
  ('remoteok', 'Remote OK', 'remote_feed', 'Remote OK', 'https://remoteok.com', true, true),
  ('jooble', 'Jooble API', 'aggregator_api', 'Jooble', 'https://jooble.org', true, true),
  ('jsearch', 'JSearch (RapidAPI)', 'aggregator_api', 'JSearch / Google for Jobs', null, true, false),
  ('manual_gov', 'Curated Gov/PSU & Local Internships', 'manual', 'Official Portal / Curated', null, false, true)
on conflict (id) do nothing;

-- =========================================================================
-- Row-Level Security (RLS) Locks
-- =========================================================================
alter table public.sources enable row level security;
alter table public.sync_runs enable row level security;
alter table public.raw_listings enable row level security;
alter table public.listings enable row level security;

-- Public visitors (and signed-in users) can ONLY read enabled sources.
drop policy if exists "Public read enabled sources" on public.sources;
create policy "Public read enabled sources"
  on public.sources for select
  to anon, authenticated
  using (is_enabled = true);

-- Public visitors can ONLY read active, non-scam-flagged listings.
-- Writes are restricted to service_role (collectors / verified admin backend).
drop policy if exists "Public read active listings" on public.listings;
create policy "Public read active listings"
  on public.listings for select
  to anon, authenticated
  using (status = 'active' and scam_flag = false);

-- Explicit least-privilege schema/table grants (required on newer Supabase projects
-- where Data API roles do not get default grants automatically).
grant usage on schema public to anon, authenticated, service_role;
grant select on public.sources, public.listings to anon, authenticated;
grant all privileges on table public.sources, public.sync_runs, public.raw_listings, public.listings to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Lock down internal tables completely from browser clients.
revoke all on public.raw_listings, public.sync_runs from anon, authenticated;

-- =========================================================================
-- Maintenance Helper: prune raw_listings older than 30 days (keeps DB < 500 MB)
-- Run from collector/service_role only: select public.prune_old_raw_listings(30);
-- =========================================================================
create or replace function public.prune_old_raw_listings(days_to_keep integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.raw_listings
  where fetched_at < now() - make_interval(days => days_to_keep);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.prune_old_raw_listings(integer) from public, anon, authenticated;
grant execute on function public.prune_old_raw_listings(integer) to service_role;
