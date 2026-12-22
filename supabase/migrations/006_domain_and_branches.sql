-- 006_domain_and_branches.sql
-- Adds persisted canonical_domain and engineering branches (ECE, EEE, CSE, IT, ME, etc.)
-- for fast filtering and student branch matching.
-- Safe to re-run: uses IF NOT EXISTS.

alter table public.listings
  add column if not exists canonical_domain text;

alter table public.listings
  add column if not exists branches text[] not null default '{}';

alter table public.user_preferences
  add column if not exists preferred_branches text[] not null default '{}';

create index if not exists idx_listings_canonical_domain
  on public.listings (canonical_domain)
  where status = 'active' and canonical_domain is not null;

create index if not exists idx_listings_branches
  on public.listings using gin (branches)
  where status = 'active';
