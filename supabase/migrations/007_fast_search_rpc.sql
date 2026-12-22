-- 007_fast_search_rpc.sql
-- Adds pg_trgm full-substring search index, partial filter indexes, and two fast
-- SECURITY INVOKER Postgres RPCs so `/api/listings` and `/` fetch only 20 rows (~12 KB)
-- instead of pulling all 5,500+ active listings (~4.6 MB) on every cold serverless start.
-- Safe to re-run.

create extension if not exists pg_trgm;

-- Immutable generated column for fast case-insensitive substring search.
-- (Branches stay indexed via GIN separately since array_to_string is not immutable.)
alter table public.listings
  add column if not exists search_text text
  generated always as (
    lower(
      coalesce(title, '') || ' ' ||
      coalesce(company_name, '') || ' ' ||
      coalesce(summary_plain, '') || ' ' ||
      coalesce(city, '') || ' ' ||
      coalesce(state, '') || ' ' ||
      coalesce(field, '') || ' ' ||
      coalesce(canonical_domain, '')
    )
  ) stored;

-- Trigram GIN index makes ILIKE '%keyword%' instant (<5 ms on 5k-50k rows).
create index if not exists idx_listings_search_trgm
  on public.listings using gin (search_text gin_trgm_ops)
  where status = 'active' and country_code = 'IN' and scam_flag = false;

create index if not exists idx_listings_experience_level
  on public.listings (experience_level)
  where status = 'active' and country_code = 'IN' and scam_flag = false;

create index if not exists idx_listings_company_name
  on public.listings (company_name)
  where status = 'active' and country_code = 'IN' and scam_flag = false;

create index if not exists idx_listings_active_public
  on public.listings (is_gov_psu desc, posted_at desc nulls last, id asc)
  where status = 'active' and country_code = 'IN' and scam_flag = false;

-- 1. Compact facet summary (~1 KB) for dropdown counts.
create or replace function public.get_active_listing_facets()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with active as (
    select company_name, state, canonical_domain, branches
    from public.listings
    where status = 'active'
      and country_code = 'IN'
      and scam_flag = false
  )
  select jsonb_build_object(
    'totalAll', (select count(*)::int from active),
    'companyCount', (select count(distinct company_name)::int from active),
    'states', coalesce(
      (select jsonb_agg(state order by state) from (select distinct state from active where state is not null) s),
      '[]'::jsonb
    ),
    'domains', coalesce(
      (
        select jsonb_agg(jsonb_build_object('value', domain_val, 'count', cnt) order by cnt desc, domain_val asc)
        from (
          select coalesce(canonical_domain, 'Other') as domain_val, count(*)::int as cnt
          from active
          group by coalesce(canonical_domain, 'Other')
        ) d
      ),
      '[]'::jsonb
    ),
    'branches', coalesce(
      (
        select jsonb_agg(jsonb_build_object('value', br, 'count', cnt) order by cnt desc, br asc)
        from (
          select br, count(*)::int as cnt
          from active, unnest(branches) as br
          group by br
        ) b
      ),
      '[]'::jsonb
    )
  );
$$;

-- 2. Single-round-trip server-side search, filter, sort, and 20-row pagination (~12 KB).
create or replace function public.search_active_listings(
  p_q text default null,
  p_exclude text[] default '{}',
  p_type text default null,
  p_domain text default null,
  p_branch text default null,
  p_exp text default null,
  p_mode text default null,
  p_state text default null,
  p_fresh_days integer default null,
  p_batch_year integer default null,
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
      and (p_type is null or p_type = 'all' or l.employment_type = p_type)
      and (p_domain is null or p_domain = 'all' or coalesce(l.canonical_domain, 'Other') = p_domain)
      and (p_branch is null or p_branch = 'all' or l.branches @> array[p_branch])
      and (p_exp is null or p_exp = 'all' or l.experience_level = p_exp)
      and (p_mode is null or p_mode = 'all' or l.work_mode = p_mode)
      and (
        p_state is null or p_state = 'all'
        or (p_state = '__remote__' and l.work_mode = 'remote')
        or (p_state <> '__remote__' and l.state = p_state)
      )
      and (
        p_fresh_days is null
        or (l.posted_at is not null and l.posted_at >= now() - make_interval(days => p_fresh_days))
      )
      and (
        p_batch_year is null
        or (p_include_unlisted and cardinality(l.passout_years) = 0)
        or (p_batch_year = any(l.passout_years))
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

grant execute on function public.get_active_listing_facets() to anon, authenticated, service_role;
grant execute on function public.search_active_listings(
  text, text[], text, text, text, text, text, text, integer, integer, boolean, boolean, boolean, uuid[], text, integer, integer
) to anon, authenticated, service_role;
