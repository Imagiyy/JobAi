-- 011_phenom.sql
-- Registers permitted Phenom People (/widgets) public career-site connector
-- (e.g., Tessolve Semiconductor, Quest Global).
-- Safe to re-run: uses ON CONFLICT DO NOTHING.

insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('phenom', 'Phenom Career Sites', 'ats', 'Company Careers (Phenom)', null, false, true)
on conflict (id) do nothing;
