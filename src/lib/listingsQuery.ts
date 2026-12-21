import { cacheLife } from "next/cache";
import { createSupabasePublic } from "@/lib/supabasePublic";
import type { PublicListing } from "@/types/listing";

const PUBLIC_COLUMNS = [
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
].join(",");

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

  const { data, error } = await supabase
    .from("listings")
    .select(PUBLIC_COLUMNS)
    .eq("status", "active")
    .eq("country_code", "IN")
    .eq("scam_flag", false)
    .order("is_gov_psu", { ascending: false })
    .order("posted_at", { ascending: false, nullsFirst: false })
    // Covers current ~906 active rows cleanly; switch to server-side pagination past ~1,500–2,000 rows.
    .limit(1500);

  if (error) {
    return {
      listings: [],
      fetchedAtMs: Date.now(),
      errorMessage: "Could not load opportunities right now. Please try again shortly.",
    };
  }

  return {
    listings: (data ?? []) as unknown as PublicListing[],
    fetchedAtMs: Date.now(),
    errorMessage: null,
  };
}
