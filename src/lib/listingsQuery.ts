import { cacheLife } from "next/cache";
import { indexCatalogListings, type BrowseFacets, type IndexedListing } from "@/lib/browseEngine";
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

const COLS_WITH_V6 = [...BASE_COLUMNS, "passout_years", "canonical_domain", "branches"].join(",");
const COLS_WITH_PASSOUT = [...BASE_COLUMNS, "passout_years"].join(",");
const COLS_LEGACY = BASE_COLUMNS.join(",");

export async function getActiveListings(): Promise<{
  listings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}> {
  "use cache";
  cacheLife("minutes");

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
  let schemaTier: "v6" | "v4" | "legacy" = "v6";
  const allRows: PublicListing[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const queryForTier = (tier: "v6" | "v4" | "legacy") =>
      supabase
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

    let res = await queryForTier(schemaTier);

    // Zero-downtime fallback before migration 006 / 004 are applied.
    if (res.error?.code === "42703" && schemaTier === "v6") {
      schemaTier = "v4";
      res = await queryForTier(schemaTier);
    }
    if (res.error?.code === "42703" && schemaTier === "v4") {
      schemaTier = "legacy";
      res = await queryForTier(schemaTier);
    }

    if (res.error) {
      return {
        listings: [],
        fetchedAtMs: Date.now(),
        errorMessage: "Could not load opportunities right now. Please try again shortly.",
      };
    }

    const batch = (res.data ?? []) as unknown as PublicListing[];
    allRows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return {
    listings: allRows,
    fetchedAtMs: Date.now(),
    errorMessage: null,
  };
}

export async function getIndexedCatalog(): Promise<{
  indexed: IndexedListing[];
  facets: BrowseFacets;
  fetchedAtMs: number;
  errorMessage: string | null;
}> {
  const { listings, fetchedAtMs, errorMessage } = await getActiveListings();
  const { indexed, facets } = indexCatalogListings(listings);
  return { indexed, facets, fetchedAtMs, errorMessage };
}
