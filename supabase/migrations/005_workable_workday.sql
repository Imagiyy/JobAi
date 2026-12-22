-- 005_workable_workday.sql
-- Registers permitted Workable and Workday public career-board connectors
-- and adds a partial index on active listing fields for faster filtering.
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT DO NOTHING.

insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('workable', 'Workable ATS Boards', 'ats', 'Company Careers (Workable)', null, false, true),
  ('workday', 'Workday Career Sites', 'ats', 'Company Careers (Workday)', null, false, true)
on conflict (id) do nothing;

create index if not exists idx_listings_field
  on public.listings (field)
  where status = 'active' and field is not null;
