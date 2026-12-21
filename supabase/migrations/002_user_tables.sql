-- 002_user_tables.sql
-- Phase 3 tables: user profiles (DPDP consent + 18+ + admin role), saved preferences,
-- bookmarks / hide / application tracker, scam & broken-link reports (with 2-user auto-hide),
-- admin curation policies, and self-service DPDP account deletion.
-- Safe to re-run: uses IF NOT EXISTS and DROP POLICY IF EXISTS.

-- 1. User profiles (minimal data only — email stays inside auth.users).
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  age_18_confirmed boolean not null default false,
  consent_accepted_at timestamptz,
  role text not null default 'user' check (role in ('user', 'admin')),
  -- Unused hook for a future premium tier.
  plan_tier text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- Prevent regular users from escalating their own role or plan_tier via API calls.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.role is distinct from old.role then
      raise exception 'Not permitted to change role';
    end if;
    if new.plan_tier is distinct from old.plan_tier then
      raise exception 'Not permitted to change plan_tier';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileged on public.user_profiles;
create trigger trg_protect_profile_privileged
  before update on public.user_profiles
  for each row execute function public.protect_profile_privileged_columns();

-- Auto-create an unconfirmed profile row when a new auth user signs up.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 2. Saved filter preferences powering "My Matches".
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  include_keywords text[] not null default '{}',
  exclude_keywords text[] not null default '{}',
  preferred_fields text[] not null default '{}',
  preferred_types text[] not null default '{}',
  preferred_work_modes text[] not null default '{}',
  preferred_states text[] not null default '{}',
  preferred_experience text[] not null default '{}',
  paid_only boolean not null default false,
  include_not_disclosed_pay boolean not null default true,
  gov_psu_preference text not null default 'include'
    check (gov_psu_preference in ('include', 'only', 'exclude')),
  -- Future multi-country and notification hooks (unused in v1).
  preferred_country text not null default 'IN',
  alerts_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- 3. Bookmarks, hidden listings, and Option B Application Tracker in one table.
create table if not exists public.user_listing_actions (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  is_bookmarked boolean not null default false,
  is_hidden boolean not null default false,
  tracker_status text not null default 'none'
    check (tracker_status in ('none', 'saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn')),
  applied_at date,
  note text not null default '' check (char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index if not exists idx_user_listing_actions_user
  on public.user_listing_actions (user_id);

drop trigger if exists trg_user_listing_actions_updated_at on public.user_listing_actions;
create trigger trg_user_listing_actions_updated_at
  before update on public.user_listing_actions
  for each row execute function public.set_updated_at();

-- 4. User reports (broken link / scam / duplicate) — max 1 report per user per listing.
create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('scam_fee', 'broken_link', 'expired', 'duplicate', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_user_id)
);

create index if not exists idx_listing_reports_status
  on public.listing_reports (status, created_at desc);

-- Auto-hide a listing temporarily once 2 distinct signed-in users report it as scam_fee.
create or replace function public.auto_hide_reported_scam_listing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  distinct_scam_reports integer;
begin
  if new.reason = 'scam_fee' and new.status = 'open' then
    select count(distinct reporter_user_id)
      into distinct_scam_reports
    from public.listing_reports
    where listing_id = new.listing_id
      and reason = 'scam_fee'
      and status = 'open';

    if distinct_scam_reports >= 2 then
      update public.listings
      set scam_flag = true,
          scam_reason = 'Auto-hidden: flagged as scam/fee by 2+ users pending admin review'
      where id = new.listing_id
        and scam_flag = false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_auto_hide_scam_report on public.listing_reports;
create trigger trg_auto_hide_scam_report
  after insert on public.listing_reports
  for each row execute function public.auto_hide_reported_scam_listing();

-- Helper: returns true only if the logged-in user has role = 'admin' in user_profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- Helper: DPDP self-service account & data deletion (cascades all user tables).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to delete account';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- =========================================================================
-- Enable Row-Level Security (RLS) on all new tables
-- =========================================================================
alter table public.user_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_listing_actions enable row level security;
alter table public.listing_reports enable row level security;

-- user_profiles: strictly own row only.
drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile"
  on public.user_profiles for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users insert own profile" on public.user_profiles;
create policy "Users insert own profile"
  on public.user_profiles for insert
  to authenticated
  with check (user_id = auth.uid() and role = 'user' and plan_tier = 'free');

drop policy if exists "Users update own profile" on public.user_profiles;
create policy "Users update own profile"
  on public.user_profiles for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- user_preferences: strictly own row only.
drop policy if exists "Users manage own preferences" on public.user_preferences;
create policy "Users manage own preferences"
  on public.user_preferences for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- user_listing_actions: strictly own rows only.
drop policy if exists "Users manage own listing actions" on public.user_listing_actions;
create policy "Users manage own listing actions"
  on public.user_listing_actions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- listing_reports: signed-in users can file/view their own reports; admins manage all.
drop policy if exists "Users submit own reports" on public.listing_reports;
create policy "Users submit own reports"
  on public.listing_reports for insert
  to authenticated
  with check (reporter_user_id = auth.uid());

drop policy if exists "Users read own reports or admin all" on public.listing_reports;
create policy "Users read own reports or admin all"
  on public.listing_reports for select
  to authenticated
  using (reporter_user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins update reports" on public.listing_reports;
create policy "Admins update reports"
  on public.listing_reports for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Split SELECT policies so `anon` never touches `is_admin()` or `user_listing_actions`
-- (Postgres checks referenced table/function privileges even inside short-circuited OR clauses).
drop policy if exists "Public read active listings" on public.listings;
create policy "Public read active listings"
  on public.listings for select
  to anon, authenticated
  using (status = 'active' and scam_flag = false);

drop policy if exists "Authenticated read saved or admin listings" on public.listings;
create policy "Authenticated read saved or admin listings"
  on public.listings for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.user_listing_actions ula
      where ula.user_id = auth.uid()
        and ula.listing_id = listings.id
        and (ula.is_bookmarked = true or ula.tracker_status <> 'none')
    )
  );

drop policy if exists "Admins insert listings" on public.listings;
create policy "Admins insert listings"
  on public.listings for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins update listings" on public.listings;
create policy "Admins update listings"
  on public.listings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete listings" on public.listings;
create policy "Admins delete listings"
  on public.listings for delete
  to authenticated
  using (public.is_admin());

-- Allow admins to inspect sync_runs health logs and toggle sources.
drop policy if exists "Admins read sync_runs" on public.sync_runs;
create policy "Admins read sync_runs"
  on public.sync_runs for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins read all sources" on public.sources;
create policy "Admins read all sources"
  on public.sources for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins update sources" on public.sources;
create policy "Admins update sources"
  on public.sources for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =========================================================================
-- Explicit least-privilege grants for Data API roles
-- =========================================================================
grant select, insert on public.user_profiles to authenticated;
grant update (display_name, age_18_confirmed, consent_accepted_at) on public.user_profiles to authenticated;
grant select, insert, update, delete on public.user_preferences, public.user_listing_actions to authenticated;
grant select, insert, update on public.listing_reports to authenticated;
grant insert, update, delete on public.listings to authenticated; -- strictly blocked unless is_admin()
grant select on public.sync_runs to authenticated; -- strictly blocked unless is_admin()
grant update (is_enabled) on public.sources to authenticated; -- strictly blocked unless is_admin()

grant all privileges on table
  public.user_profiles,
  public.user_preferences,
  public.user_listing_actions,
  public.listing_reports
to service_role;

-- Note: to promote your own account to admin after signing in once with Google:
-- update public.user_profiles
-- set role = 'admin'
-- where user_id = (select id from auth.users where email = 'zuwiabrar@gmail.com');
