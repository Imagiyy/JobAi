import { cacheLife } from "next/cache";
import {
  indexCatalogListings,
  type BrowseFacets,
  type IndexedListing,
} from "@/lib/browseEngine";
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
