import { loadEnvLocalIfPresent } from "./env";
import { buildDedupKey } from "./normalize";
import { createSupabaseAdmin } from "./supabaseAdmin";
import type { NormalizedListing } from "./types";

const SAMPLE_IDS = [
  "sample-gov-ssc",
  "sample-gov-upsc",
  "sample-gov-ibps",
  "sample-gov-rrb",
  "sample-gov-empnews",
];

// Clearly marked prototype sample rows linking only to real official portals.
// Remove anytime with: npx tsx collectors/seed-sample-gov.ts --remove
const SAMPLE_ROWS: NormalizedListing[] = [
  {
    source_id: "manual_gov",
    external_id: "sample-gov-ssc",
    title: "[SAMPLE] SSC Combined Graduate Level (CGL) — Monitor Official Notice",
    company_name: "Staff Selection Commission (SSC)",
    summary_plain:
      "Sample Gov/PSU prototype card showing how central government exam notices display deadlines, vacancies, official fees, and age notes. Always verify live dates directly on ssc.gov.in.",
    apply_url: "https://ssc.gov.in",
    attribution_name: "Official Portal (SSC)",
    attribution_url: "https://ssc.gov.in",
    employment_type: "gov_psu",
    work_mode: "onsite",
    field: "Government Administration",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "ug",
    passout_years: [],
    city: null,
    state: null,
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "Varies by cycle (see official PDF)",
      official_fee: "Check official notice (exemptions apply per govt rules)",
      age_limit_note: "Typically 18–32 yrs depending on post",
      ad_number: "SAMPLE-PLACEHOLDER",
    },
    deadline: null,
    posted_at: new Date().toISOString(),
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("Staff Selection Commission", "sample ssc cgl", "india"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "sample-gov-upsc",
    title: "[SAMPLE] UPSC Active Examinations — Official Portal",
    company_name: "Union Public Service Commission (UPSC)",
    summary_plain:
      "Sample Gov/PSU card for Union Public Service Commission notifications. Replace with real active exam notices via the Phase 3 Admin curation form.",
    apply_url: "https://upsc.gov.in",
    attribution_name: "Official Portal (UPSC)",
    attribution_url: "https://upsc.gov.in",
    employment_type: "gov_psu",
    work_mode: "onsite",
    field: "Civil Services",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "ug",
    passout_years: [],
    city: "Delhi",
    state: "Delhi",
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "See official notification PDF",
      official_fee: "Official govt exam fee applies (verify on upsc.gov.in)",
      age_limit_note: "Varies by exam notification",
      ad_number: "SAMPLE-PLACEHOLDER",
    },
    deadline: null,
    posted_at: new Date().toISOString(),
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("UPSC", "sample upsc exams", "delhi"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "sample-gov-ibps",
    title: "[SAMPLE] IBPS Banking Recruitment — Official Portal",
    company_name: "Institute of Banking Personnel Selection (IBPS)",
    summary_plain:
      "Sample card demonstrating public-sector banking exams (PO / Clerk / SO). Official recruitment fees are never flagged by the private-role scam guard.",
    apply_url: "https://www.ibps.in",
    attribution_name: "Official Portal (IBPS)",
    attribution_url: "https://www.ibps.in",
    employment_type: "gov_psu",
    work_mode: "onsite",
    field: "Banking & Finance",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "ug",
    passout_years: [],
    city: null,
    state: null,
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "Varies by participating bank",
      official_fee: "Official IBPS fee only — verify on ibps.in",
      age_limit_note: "Typically 20–30 yrs (see official notice)",
      ad_number: "SAMPLE-PLACEHOLDER",
    },
    deadline: null,
    posted_at: new Date().toISOString(),
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("IBPS", "sample banking recruitment", "india"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "sample-gov-rrb",
    title: "[SAMPLE] Indian Railways / RRB Recruitments — Official Notice Hub",
    company_name: "Railway Recruitment Boards (RRB)",
    summary_plain:
      "Sample card for Railway technical, NTPC, and apprentice openings across Indian states. Always confirm active zones and closing dates on official RRB websites.",
    apply_url: "https://indianrailways.gov.in",
    attribution_name: "Official Portal (Indian Railways)",
    attribution_url: "https://indianrailways.gov.in",
    employment_type: "apprenticeship",
    work_mode: "onsite",
    field: "Operations & Engineering",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "10th_12th",
    passout_years: [],
    city: null,
    state: null,
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "Varies by zone",
      official_fee: "See official CEN notification PDF",
      age_limit_note: "Varies by post level",
      ad_number: "SAMPLE-PLACEHOLDER",
    },
    deadline: null,
    posted_at: new Date().toISOString(),
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("RRB", "sample railway recruitment", "india"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "sample-gov-empnews",
    title: "[SAMPLE] Employment News Weekly Highlights — Official Portal",
    company_name: "Ministry of Information & Broadcasting (Employment News)",
    summary_plain:
      "Sample placeholder representing weekly curated entries sourced from official Employment News notices and PSU career portals.",
    apply_url: "https://employmentnews.gov.in",
    attribution_name: "Official Portal (Employment News)",
    attribution_url: "https://employmentnews.gov.in",
    employment_type: "gov_psu",
    work_mode: "onsite",
    field: "General / Multi-Department",
    industry: "Government / PSU",
    experience_level: "any",
    education_level: "any",
    passout_years: [],
    city: null,
    state: null,
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "Weekly digest placeholder",
      official_fee: "Check individual official notice",
      age_limit_note: "Check individual official notice",
      ad_number: "SAMPLE-PLACEHOLDER",
    },
    deadline: null,
    posted_at: new Date().toISOString(),
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("Employment News", "sample weekly highlights", "india"),
    listing_origin: "curated",
  },
];

async function main(): Promise<void> {
  loadEnvLocalIfPresent();
  const remove = process.argv.includes("--remove");
  const supabase = createSupabaseAdmin();

  if (remove) {
    const { error } = await supabase
      .from("listings")
      .delete()
      .eq("source_id", "manual_gov")
      .in("external_id", SAMPLE_IDS);
    if (error) throw new Error(error.message);
    console.log("Removed sample Gov/PSU rows.");
    return;
  }

  const nowIso = new Date().toISOString();
  const rows = SAMPLE_ROWS.map((r) => ({
    ...r,
    last_seen_at: nowIso,
    missing_runs_count: 0,
    status: "active",
  }));

  const { error } = await supabase
    .from("listings")
    .upsert(rows, { onConflict: "source_id,external_id" });
  if (error) throw new Error(error.message);

  console.log(`Seeded ${rows.length} clearly labeled [SAMPLE] Gov/PSU rows.`);
}

main().catch((err) => {
  console.error("Gov sample seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
