-- 008_multi_select_search_rpc.sql
-- Adds multi-select support (OR within each filter, AND across filters) to the
-- fast single-round-trip Postgres search RPC. Keeps v1 intact for zero downtime.
-- Safe to re-run.

create or replace function public.search_active_listings_v2(
  p_q text default null,
  p_exclude text[] default '{}',
  p_types text[] default '{}',
  p_domains text[] default '{}',
  p_branches text[] default '{}',
  p_exps text[] default '{}',
  p_modes text[] default '{}',
  p_states text[] default '{}',
  p_fresh_days integer default null,
  p_batch_years integer[] default '{}',
  p_include_unlisted boolean default true,
  p_paid_only boolean default false,
  p_gov_only boolean default false,
  p_hidden_ids uuid[] default '{}',
  p_sort text default 'newest',
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select
      nullif(lower(trim(coalesce(p_q, ''))), '') as q,
      greatest(1, least(coalesce(p_page_size, 20), 50)) as lim,
      greatest(1, coalesce(p_page, 1)) as pg
  ),
  filtered as (
    select
      l.id, l.source_id, l.title, l.company_name, l.summary_plain, l.apply_url,
      l.attribution_name, l.attribution_url, l.employment_type, l.work_mode,
      l.field, l.industry, l.canonical_domain, l.branches, l.experience_level,
      l.education_level, l.passout_years, l.city, l.state, l.country_code,
      l.currency, l.pay_min, l.pay_max, l.pay_period, l.is_unpaid,
      l.is_gov_psu, l.gov_meta, l.deadline, l.posted_at
    from public.listings l, params p
    where l.status = 'active'
      and l.country_code = 'IN'
      and l.scam_flag = false
      and (cardinality(coalesce(p_hidden_ids, '{}')) = 0 or not (l.id = any(p_hidden_ids)))
      and (cardinality(coalesce(p_types, '{}')) = 0 or l.employment_type = any(p_types))
      and (cardinality(coalesce(p_domains, '{}')) = 0 or coalesce(l.canonical_domain, 'Other') = any(p_domains))
      and (cardinality(coalesce(p_branches, '{}')) = 0 or l.branches && p_branches)
      and (cardinality(coalesce(p_exps, '{}')) = 0 or l.experience_level = any(p_exps))
      and (cardinality(coalesce(p_modes, '{}')) = 0 or l.work_mode = any(p_modes))
      and (
        cardinality(coalesce(p_states, '{}')) = 0
        or ('__remote__' = any(p_states) and l.work_mode = 'remote')
        or (l.state is not null and l.state = any(p_states))
      )
      and (
        p_fresh_days is null
        or (l.posted_at is not null and l.posted_at >= now() - make_interval(days => p_fresh_days))
      )
      and (
        cardinality(coalesce(p_batch_years, '{}')) = 0
        or (p_include_unlisted and cardinality(l.passout_years) = 0)
        or (l.passout_years && p_batch_years)
      )
      and (not coalesce(p_paid_only, false) or l.is_unpaid = false)
      and (not coalesce(p_gov_only, false) or l.is_gov_psu = true)
      and (
        p.q is null
        or l.search_text like '%' || p.q || '%'
        or exists (
          select 1 from unnest(l.branches) br where lower(br) = p.q
        )
      )
      and (
        cardinality(coalesce(p_exclude, '{}')) = 0
        or not exists (
          select 1
          from unnest(p_exclude) ex
          where trim(ex) <> ''
            and l.search_text like '%' || lower(trim(ex)) || '%'
        )
      )
  ),
  meta as (
    select count(*)::int as total from filtered
  ),
  paged as (
    select f.*
    from filtered f
    order by
      case when p_sort = 'deadline' and f.deadline is not null then 0 when p_sort = 'deadline' then 1 else 0 end asc,
      case when p_sort = 'deadline' then f.deadline end asc nulls last,
      case when p_sort = 'student_first' then
        case
          when f.employment_type = 'internship' then 0
          when f.employment_type = 'apprenticeship' then 1
          when f.employment_type = 'graduate_trainee' then 2
          when f.experience_level = 'student' then 3
          when f.experience_level = 'fresher' then 4
          when f.experience_level = 'junior' then 5
          when f.is_gov_psu then 6
          else 7
        end
      end asc nulls last,
      case when p_sort = 'pay_first' then
        case when not f.is_unpaid and (f.pay_min is not null or f.pay_max is not null) then 0 else 1 end
      end asc nulls last,
      case when p_sort = 'pay_first' then coalesce(f.pay_max, f.pay_min, 0) end desc nulls last,
      case when p_sort = 'company_asc' then f.company_name end asc nulls last,
      case when p_sort = 'company_asc' then f.title end asc nulls last,
      case when coalesce(p_sort, 'newest') = 'newest' then f.is_gov_psu end desc nulls last,
      f.posted_at desc nulls last,
      f.id asc
    limit (select lim from params)
    offset (
      (least((select pg from params), greatest(1, ceil((select total from meta)::numeric / (select lim from params))::int)) - 1)
      * (select lim from params)
    )
  )
  select jsonb_build_object(
    'total', (select total from meta),
    'items', coalesce((select jsonb_agg(row_to_json(paged)) from paged), '[]'::jsonb)
  );
$$;

grant execute on function public.search_active_listings_v2(
  text, text[], text[], text[], text[], text[], text[], text[], integer, integer[], boolean, boolean, boolean, uuid[], text, integer, integer
) to anon, authenticated, service_role;
