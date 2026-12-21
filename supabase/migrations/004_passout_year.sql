-- 004_passout_year.sql
-- Adds passout_years (batch / graduation year) to listings, submission tickets, and user preferences,
-- plus registers the permitted Remotive public API source.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.

alter table public.listings
  add column if not exists passout_years integer[] not null default '{}';

alter table public.opportunity_submissions
  add column if not exists passout_years integer[] not null default '{}';

alter table public.user_preferences
  add column if not exists preferred_passout_years integer[] not null default '{}';

create index if not exists idx_listings_passout_years
  on public.listings using gin (passout_years)
  where status = 'active';

insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('remotive', 'Remotive', 'remote_feed', 'Remotive', 'https://remotive.com', true, true)
on conflict (id) do nothing;
