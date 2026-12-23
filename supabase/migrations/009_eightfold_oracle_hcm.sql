-- 009_eightfold_oracle_hcm.sql
-- Registers permitted Eightfold (/api/pcsx/search) and Oracle Cloud HCM
-- (Recruiting CE REST API) public career-board connectors.
-- Safe to re-run: uses ON CONFLICT DO NOTHING.

insert into public.sources (id, name, kind, attribution_label, attribution_url, preserve_apply_url, is_enabled)
values
  ('eightfold', 'Eightfold Career Sites', 'ats', 'Company Careers (Eightfold)', null, false, true),
  ('oracle_hcm', 'Oracle Cloud HCM Career Sites', 'ats', 'Company Careers (Oracle Cloud)', null, false, true)
on conflict (id) do nothing;
