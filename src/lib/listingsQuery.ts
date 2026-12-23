import { cacheLife } from "next/cache";
import {
  filterAndSortListings,
  indexCatalogListings,
  type BrowseFacets,
  type BrowseFilterParams,
  type BrowsePageResult,
  type IndexedListing,
} from "@/lib/browseEngine";
import { CANONICAL_DOMAINS, ENGINEERING_BRANCHES } from "@/lib/fields";
import { createSupabasePublic } from "@/lib/supabasePublic";
import type { PublicListing } from "@/types/listing";

const BASE_COLUMNS = [
  "id",
  "source_id",
  "title",
  "company_name",
  "summary_plain",
  "apply_url",
  "attribution_name",
  "attribution_url",
  "employment_type",
  "work_mode",
  "field",
  "industry",
  "experience_level",
  "education_level",
  "city",
  "state",
  "country_code",
  "currency",
  "pay_min",
  "pay_max",
  "pay_period",
  "is_unpaid",
  "is_gov_psu",
  "gov_meta",
  "deadline",
  "posted_at",
];

const COLS_WITH_V6 = [
  ...BASE_COLUMNS,
  "passout_years",
  "canonical_domain",
  "branches",
].join(",");
const COLS_WITH_PASSOUT = [...BASE_COLUMNS, "passout_years"].join(",");
const COLS_LEGACY = BASE_COLUMNS.join(",");

type CatalogPayload = {
  indexed: IndexedListing[];
  facets: BrowseFacets;
  fetchedAtMs: number;
  errorMessage: string | null;
};

const CATALOG_TTL_MS = 60_000;
let cachedCatalog: CatalogPayload | null = null;
let inflightCatalog: Promise<CatalogPayload> | null = null;

async function fetchActiveListingsFromSupabase(): Promise<{
  listings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}> {
  const supabase = createSupabasePublic();
  if (!supabase) {
    return {
      listings: [],
      fetchedAtMs: Date.now(),
      errorMessage:
        "Supabase public environment variables are missing. Check .env.local.",
    };
  }

  const PAGE_SIZE = 1000;
  const MAX_PAGES = 10;

  const fetchPage = async (page: number, tier: "v6" | "v4" | "legacy") => {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    return supabase
      .from("listings")
      .select(
        tier === "v6"
          ? COLS_WITH_V6
          : tier === "v4"
            ? COLS_WITH_PASSOUT
            : COLS_LEGACY
      )
      .eq("status", "active")
      .eq("country_code", "IN")
      .eq("scam_flag", false)
      .order("is_gov_psu", { ascending: false })
      .order("posted_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, to);
  };

  // Fetch exact count + page 0 in parallel so we know how many remaining pages to fetch concurrently.
  let schemaTier: "v6" | "v4" | "legacy" = "v6";
  const [countRes, firstPageInit] = await Promise.all([
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .eq("country_code", "IN")
      .eq("scam_flag", false),
    fetchPage(0, schemaTier),
  ]);

  let firstRes = firstPageInit;
  if (firstRes.error?.code === "42703" && schemaTier === "v6") {
    schemaTier = "v4";
    firstRes = await fetchPage(0, schemaTier);
  }
  if (firstRes.error?.code === "42703" && schemaTier === "v4") {
    schemaTier = "legacy";
    firstRes = await fetchPage(0, schemaTier);
  }

  if (firstRes.error) {
    return {
      listings: [],
      fetchedAtMs: Date.now(),
      errorMessage:
        "Could not load opportunities right now. Please try again shortly.",
    };
  }

  const allRows = [...((firstRes.data ?? []) as unknown as PublicListing[])];
  const totalCount = countRes.count ?? 0;

  if (allRows.length === PAGE_SIZE) {
    const neededPages =
      totalCount > PAGE_SIZE
        ? Math.min(MAX_PAGES, Math.ceil(totalCount / PAGE_SIZE))
        : MAX_PAGES;
    const remainingIndices: number[] = [];
    for (let p = 1; p < neededPages; p++) remainingIndices.push(p);

    if (remainingIndices.length > 0) {
      const restResults = await Promise.all(
        remainingIndices.map((p) => fetchPage(p, schemaTier))
      );
      for (const r of restResults) {
        if (r.error) {
          return {
            listings: [],
            fetchedAtMs: Date.now(),
            errorMessage:
              "Could not load opportunities right now. Please try again shortly.",
          };
        }
        const batch = (r.data ?? []) as unknown as PublicListing[];
        allRows.push(...batch);
      }
    }
  }

  return {
    listings: allRows,
    fetchedAtMs: Date.now(),
    errorMessage: null,
  };
}

export async function getActiveListings(): Promise<{
  listings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}> {
  "use cache";
  cacheLife("minutes");
  return fetchActiveListingsFromSupabase();
}

/**
 * Runtime-friendly indexed catalog shared across `/api/listings` and `/api/matches`.
 * Uses parallel page fetching + 60s in-memory TTL + in-flight request dedup
 * so serverless filter queries return in <100ms when warm and ~1.5s when cold.
 */
export async function getIndexedCatalog(): Promise<CatalogPayload> {
  if (cachedCatalog && Date.now() - cachedCatalog.fetchedAtMs < CATALOG_TTL_MS) {
    return cachedCatalog;
  }

  if (inflightCatalog) {
    return inflightCatalog;
  }

  inflightCatalog = (async () => {
    try {
      const { listings, fetchedAtMs, errorMessage } =
        await fetchActiveListingsFromSupabase();
      const { indexed, facets } = indexCatalogListings(listings);
      const payload: CatalogPayload = {
        indexed,
        facets,
        fetchedAtMs,
        errorMessage,
      };
      if (!errorMessage) {
        cachedCatalog = payload;
      }
      return payload;
    } finally {
      inflightCatalog = null;
    }
  })();

  return inflightCatalog;
}

/**
 * Cached variant safe for Server Components under `cacheComponents: true`.
 */
export async function getCachedIndexedCatalog(): Promise<CatalogPayload> {
  "use cache";
  cacheLife("minutes");
  const { listings, fetchedAtMs, errorMessage } =
    await fetchActiveListingsFromSupabase();
  const { indexed, facets } = indexCatalogListings(listings);
  return { indexed, facets, fetchedAtMs, errorMessage };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FACETS_TTL_MS = 5 * 60_000;
let cachedFacets: { value: BrowseFacets; fetchedAtMs: number } | null = null;
let rpcV2UnavailableUntilMs = 0;
let rpcUnavailableUntilMs = 0;

function normalizeFacetsOrder(raw: BrowseFacets): BrowseFacets {
  const domMap = new Map(raw.domains.map((d) => [d.value, d.count]));
  const brMap = new Map(raw.branches.map((b) => [b.value, b.count]));
  return {
    totalAll: raw.totalAll ?? 0,
    companyCount: raw.companyCount ?? 0,
    states: Array.isArray(raw.states) ? raw.states : [],
    domains: CANONICAL_DOMAINS.filter((d) => (domMap.get(d) ?? 0) > 0).map((d) => ({
      value: d,
      count: domMap.get(d) ?? 0,
    })),
    branches: ENGINEERING_BRANCHES.filter((b) => (brMap.get(b) ?? 0) > 0).map(
      (b) => ({ value: b, count: brMap.get(b) ?? 0 })
    ),
  };
}

function isRpcMissingError(err: { code?: string } | null | undefined): boolean {
  return err?.code === "PGRST202" || err?.code === "42883";
}

/**
 * Fast indexed SQL path: tries `search_active_listings_v2` (migration 008, full multi-select),
 * then `search_active_listings` (migration 007) when every facet has ≤1 item,
 * and finally falls back seamlessly to `getIndexedCatalog()`.
 */
export async function queryBrowsePage(
  params: BrowseFilterParams
): Promise<{ result: BrowsePageResult; errorMessage: string | null }> {
  const supabase = createSupabasePublic();
  const pageSize = Math.min(Math.max(1, Math.floor(params.pageSize ?? 20)), 50);
  const page = Math.max(1, Math.floor(params.page ?? 1));

  const employmentTypes = (params.employmentTypes ?? []).filter((v) => v && v !== "all");
  const domains = (params.domains ?? []).filter((v) => v && v !== "all");
  const branches = (params.branches ?? []).filter((v) => v && v !== "all");
  const experiences = (params.experiences ?? []).filter((v) => v && v !== "all");
  const workModes = (params.workModes ?? []).filter((v) => v && v !== "all");
  const states = (params.states ?? []).filter((v) => v && v !== "all");
  const passoutYears = (params.passoutYears ?? []).filter(
    (y) => Number.isInteger(y) && y >= 2018 && y <= 2031
  );

  const canUseV1Rpc =
    employmentTypes.length <= 1 &&
    domains.length <= 1 &&
    branches.length <= 1 &&
    experiences.length <= 1 &&
    workModes.length <= 1 &&
    states.length <= 1 &&
    passoutYears.length <= 1;

  if (supabase && (Date.now() >= rpcV2UnavailableUntilMs || (canUseV1Rpc && Date.now() >= rpcUnavailableUntilMs))) {
    const excludeArr = (params.exclude ?? "")
      .split(",")
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 20);
    const hiddenArr = params.hiddenIds
      ? Array.from(params.hiddenIds)
          .filter((id) => UUID_RE.test(id))
          .slice(0, 200)
      : [];
    const freshDays =
      params.freshnessDays && /^\d+$/.test(params.freshnessDays)
        ? Number.parseInt(params.freshnessDays, 10)
        : null;

    const needFacets =
      !cachedFacets || Date.now() - cachedFacets.fetchedAtMs >= FACETS_TTL_MS;

    const tryV2 = Date.now() >= rpcV2UnavailableUntilMs;
    const rpcPromise = tryV2
      ? supabase.rpc("search_active_listings_v2", {
          p_q: params.q?.trim() || null,
          p_exclude: excludeArr,
          p_types: employmentTypes,
          p_domains: domains,
          p_branches: branches,
          p_exps: experiences,
          p_modes: workModes,
          p_states: states,
          p_fresh_days: freshDays,
          p_batch_years: passoutYears,
          p_include_unlisted: params.includeUnlistedBatch !== false,
          p_paid_only: Boolean(params.paidOnly),
          p_gov_only: Boolean(params.govOnly),
          p_hidden_ids: hiddenArr,
          p_sort: params.sort || "newest",
          p_page: page,
          p_page_size: pageSize,
        })
      : supabase.rpc("search_active_listings", {
          p_q: params.q?.trim() || null,
          p_exclude: excludeArr,
          p_type: employmentTypes[0] ?? null,
          p_domain: domains[0] ?? null,
          p_branch: branches[0] ?? null,
          p_exp: experiences[0] ?? null,
          p_mode: workModes[0] ?? null,
          p_state: states[0] ?? null,
          p_fresh_days: freshDays,
          p_batch_year: passoutYears[0] ?? null,
          p_include_unlisted: params.includeUnlistedBatch !== false,
          p_paid_only: Boolean(params.paidOnly),
          p_gov_only: Boolean(params.govOnly),
          p_hidden_ids: hiddenArr,
          p_sort: params.sort || "newest",
          p_page: page,
          p_page_size: pageSize,
        });

    const [rpcResInit, facetsRes] = await Promise.all([
      rpcPromise,
      needFacets
        ? supabase.rpc("get_active_listing_facets")
        : Promise.resolve({ data: cachedFacets!.value, error: null }),
    ]);

    let rpcRes = rpcResInit;
    if (tryV2 && isRpcMissingError(rpcRes.error)) {
      rpcV2UnavailableUntilMs = Date.now() + 5 * 60_000;
      if (canUseV1Rpc && Date.now() >= rpcUnavailableUntilMs) {
        rpcRes = await supabase.rpc("search_active_listings", {
          p_q: params.q?.trim() || null,
          p_exclude: excludeArr,
          p_type: employmentTypes[0] ?? null,
          p_domain: domains[0] ?? null,
          p_branch: branches[0] ?? null,
          p_exp: experiences[0] ?? null,
          p_mode: workModes[0] ?? null,
          p_state: states[0] ?? null,
          p_fresh_days: freshDays,
          p_batch_year: passoutYears[0] ?? null,
          p_include_unlisted: params.includeUnlistedBatch !== false,
          p_paid_only: Boolean(params.paidOnly),
          p_gov_only: Boolean(params.govOnly),
          p_hidden_ids: hiddenArr,
          p_sort: params.sort || "newest",
          p_page: page,
          p_page_size: pageSize,
        });
      }
    }

    if (!rpcRes.error && rpcRes.data && !facetsRes.error && facetsRes.data) {
      const facets = needFacets
        ? normalizeFacetsOrder(facetsRes.data as BrowseFacets)
        : (facetsRes.data as BrowseFacets);
      if (needFacets) {
        cachedFacets = { value: facets, fetchedAtMs: Date.now() };
      }

      const payload = rpcRes.data as { total: number; items: PublicListing[] };
      const total = payload.total ?? 0;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, totalPages);

      return {
        result: {
          items: Array.isArray(payload.items) ? payload.items : [],
          total,
          page: safePage,
          pageSize,
          totalPages,
          fetchedAtMs: Date.now(),
          facets,
        },
        errorMessage: null,
      };
    }

    if (
      isRpcMissingError(facetsRes.error) ||
      (!tryV2 && isRpcMissingError(rpcRes.error))
    ) {
      rpcUnavailableUntilMs = Date.now() + 5 * 60_000;
    }
  }

  // Zero-downtime fallback before migration 008 / 007 are executed.
  const { indexed, facets, fetchedAtMs, errorMessage } =
    await getIndexedCatalog();
  if (errorMessage) {
    return {
      result: {
        items: [],
        total: 0,
        page: 1,
        pageSize,
        totalPages: 1,
        fetchedAtMs,
        facets,
      },
      errorMessage,
    };
  }
  return {
    result: filterAndSortListings(indexed, facets, params, fetchedAtMs),
    errorMessage: null,
  };
}

/**
 * Cached initial page 1 for `/` Server Component prerendering.
 */
export async function getCachedInitialBrowsePage(): Promise<{
  initialPage: BrowsePageResult;
  errorMessage: string | null;
}> {
  "use cache";
  cacheLife("minutes");
  const { result, errorMessage } = await queryBrowsePage({
    page: 1,
    pageSize: 20,
    sort: "newest",
  });
  return { initialPage: result, errorMessage };
}
