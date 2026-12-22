import { cacheLife } from "next/cache";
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

const PUBLIC_COLUMNS_WITH_PASSOUT = [...BASE_COLUMNS, "passout_years"].join(",");
const PUBLIC_COLUMNS_LEGACY = BASE_COLUMNS.join(",");

export async function getActiveListings(): Promise<{
  listings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}> {
  "use cache";
  // Cache public active listings briefly to protect Supabase Free egress limits.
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

  // PostgREST caps each single request at 1,000 rows — page cleanly up to 10,000 rows.
  const PAGE_SIZE = 1000;
  const MAX_PAGES = 10;
  let includePassout = true;
  const allRows: PublicListing[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    let res = await supabase
      .from("listings")
      .select(includePassout ? PUBLIC_COLUMNS_WITH_PASSOUT : PUBLIC_COLUMNS_LEGACY)
      .eq("status", "active")
      .eq("country_code", "IN")
      .eq("scam_flag", false)
      .order("is_gov_psu", { ascending: false })
      .order("posted_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, to);

    // Zero-downtime fallback if migration 004_passout_year.sql hasn't been run yet.
    if (res.error && includePassout && res.error.code === "42703") {
      includePassout = false;
      res = await supabase
        .from("listings")
        .select(PUBLIC_COLUMNS_LEGACY)
        .eq("status", "active")
        .eq("country_code", "IN")
        .eq("scam_flag", false)
        .order("is_gov_psu", { ascending: false })
        .order("posted_at", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true })
        .range(from, to);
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
