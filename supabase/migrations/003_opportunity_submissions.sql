-- 003_opportunity_submissions.sql
-- Adds SmartRecruiters source + user-submitted opportunity ticket queue (admin verifies before publishing).
-- Safe to re-run: uses IF NOT EXISTS, ON CONFLICT DO NOTHING, and DROP POLICY IF EXISTS.

-- 1. Register SmartRecruiters ATS connector in public.sources.
insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('smartrecruiters', 'SmartRecruiters ATS Boards', 'ats', 'Company Careers (SmartRecruiters)', null, false, true)
on conflict (id) do nothing;

-- 2. Ticket queue for logged-in users to submit openings (verified by admin before going live).
create table if not exists public.opportunity_submissions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references auth.users(id) on delete cascade,

  title text not null check (char_length(title) between 3 and 200),
  company_name text not null check (char_length(company_name) between 2 and 160),
  apply_url text not null check (apply_url ~* '^https?://'),
  summary_plain text not null default '' check (char_length(summary_plain) <= 500),

  employment_type text not null default 'internship'
    check (employment_type in (
      'internship', 'full_time', 'part_time', 'freelance',
      'contract', 'apprenticeship', 'graduate_trainee', 'gov_psu', 'other'
    )),
  work_mode text not null default 'unknown'
    check (work_mode in ('remote', 'hybrid', 'onsite', 'unknown')),
  field text,
  industry text,
  experience_level text not null default 'fresher'
    check (experience_level in ('student', 'fresher', 'junior', 'mid', 'senior', 'any')),
  city text,
  state text,
  country_code text not null default 'IN',
  currency text not null default 'INR',
  pay_min numeric,
  pay_max numeric,
  pay_period text check (pay_period is null or pay_period in ('monthly', 'annual', 'hourly', 'project')),
  is_unpaid boolean not null default false,
  is_gov_psu boolean not null default false,
  gov_meta jsonb,
  deadline date,

  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '' check (char_length(admin_note) <= 400),
  published_listing_id uuid references public.listings(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_submissions_status_created
  on public.opportunity_submissions (status, created_at desc);
create index if not exists idx_submissions_user
  on public.opportunity_submissions (submitted_by, created_at desc);

-- Anti-spam guard: max 10 open pending tickets per user at a time.
create or replace function public.limit_pending_submissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  open_count integer;
begin
  select count(*) into open_count
  from public.opportunity_submissions
  where submitted_by = new.submitted_by
    and status = 'pending';

  if open_count >= 10 then
    raise exception 'Maximum 10 pending submissions allowed at a time. Please wait for admin review.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_limit_pending_submissions on public.opportunity_submissions;
create trigger trg_limit_pending_submissions
  before insert on public.opportunity_submissions
  for each row execute function public.limit_pending_submissions();

-- Row-Level Security (RLS)
alter table public.opportunity_submissions enable row level security;

drop policy if exists "Users submit pending tickets" on public.opportunity_submissions;
create policy "Users submit pending tickets"
  on public.opportunity_submissions for insert
  to authenticated
  with check (
    submitted_by = auth.uid()
    and status = 'pending'
    and published_listing_id is null
  );

drop policy if exists "Users view own tickets or admin all" on public.opportunity_submissions;
create policy "Users view own tickets or admin all"
  on public.opportunity_submissions for select
  to authenticated
  using (submitted_by = auth.uid() or public.is_admin());

drop policy if exists "Admins review tickets" on public.opportunity_submissions;
create policy "Admins review tickets"
  on public.opportunity_submissions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Explicit least-privilege grants
grant select, insert, update on public.opportunity_submissions to authenticated; -- update strictly gated by is_admin()
grant all privileges on table public.opportunity_submissions to service_role;
