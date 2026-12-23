-- 010_amazon_jobs.sql
-- Registers permitted Amazon Jobs public search API connector.
-- Safe to re-run: uses ON CONFLICT DO NOTHING.

insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('amazon_jobs', 'Amazon Jobs (India)', 'ats', 'Amazon Jobs', 'https://www.amazon.jobs', false, true)
on conflict (id) do nothing;
