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

// Real active Gov/PSU notifications verified via official portals on 2026-12-22.
// Always double-check closing dates & eligibility directly in the official PDF on the linked portal.
const ACTIVE_GOV_ROWS: NormalizedListing[] = [
  {
    source_id: "manual_gov",
    external_id: "gov-drdo-arde-grad-diploma-2026",
    title: "DRDO ARDE Pune — Graduate & Diploma Apprentices (2026–27)",
    company_name: "DRDO — ARDE Pune",
    summary_plain:
      "38 paid apprenticeship slots (30 Graduate, 8 Diploma) at Armament Research & Development Establishment (DRDO), Pune. Apply online via NATS 2.0 portal and verify exact branch eligibility in the official notification on drdo.gov.in.",
    apply_url: "https://www.drdo.gov.in",
    attribution_name: "Official Portal (DRDO)",
    attribution_url: "https://www.drdo.gov.in",
    employment_type: "apprenticeship",
    work_mode: "onsite",
    field: "Engineering & Defence R&D",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "ug",
    passout_years: [2024, 2025, 2026],
    city: "Pune",
    state: "Maharashtra",
    country_code: "IN",
    currency: "INR",
    pay_min: 14000,
    pay_max: 15000,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "38 posts (30 Graduate, 8 Diploma)",
      official_fee: "No application fee (apply via NATS 2.0)",
      age_limit_note: "As per Apprentices Act / official notice",
      ad_number: "ARDE Pune 2026–27 (NATS 2.0)",
    },
    deadline: "2027-01-01",
    posted_at: "2026-12-10T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("DRDO ARDE Pune", "graduate diploma apprentices 2026 27", "pune"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-drdo-arde-iti-2026",
    title: "DRDO ARDE Pune — ITI Trade Apprentices (2026–27)",
    company_name: "DRDO — ARDE Pune",
    summary_plain:
      "67 ITI trade apprenticeship positions across 15 trades at ARDE Pune (DRDO) via the NAPS / Apprenticeship India portal. Check official PDF on drdo.gov.in for trade list and instructions.",
    apply_url: "https://www.drdo.gov.in",
    attribution_name: "Official Portal (DRDO)",
    attribution_url: "https://www.drdo.gov.in",
    employment_type: "apprenticeship",
    work_mode: "onsite",
    field: "Technical Trades & Defence",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "diploma",
    passout_years: [],
    city: "Pune",
    state: "Maharashtra",
    country_code: "IN",
    currency: "INR",
    pay_min: 13000,
    pay_max: 13000,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "67 posts across 15 ITI trades",
      official_fee: "No application fee (apply via NAPS)",
      age_limit_note: "As per Apprentices Act / official notice",
      ad_number: "ARDE Pune ITI 2026–27 (NAPS)",
    },
    deadline: "2027-01-01",
    posted_at: "2026-12-10T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("DRDO ARDE Pune", "iti trade apprentices 2026 27", "pune"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-drdo-chess-apprentice-2026",
    title: "DRDO CHESS Hyderabad — Graduate & Technician Apprentices",
    company_name: "DRDO — CHESS Hyderabad",
    summary_plain:
      "25 apprenticeship openings (20 Graduate, 5 Technician/Diploma) at Centre for High Energy Systems and Sciences (DRDO), Hyderabad. Applications accepted via Speed Post — verify official address and form on drdo.gov.in.",
    apply_url: "https://www.drdo.gov.in",
    attribution_name: "Official Portal (DRDO)",
    attribution_url: "https://www.drdo.gov.in",
    employment_type: "apprenticeship",
    work_mode: "onsite",
    field: "Engineering & Defence R&D",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "ug",
    passout_years: [2024, 2025, 2026],
    city: "Hyderabad",
    state: "Telangana",
    country_code: "IN",
    currency: "INR",
    pay_min: 10900,
    pay_max: 12300,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "25 posts (20 Graduate, 5 Diploma)",
      official_fee: "No application fee (Speed Post submission)",
      age_limit_note: "As per official DRDO CHESS notice",
      ad_number: "CHESS Hyderabad 2026",
    },
    deadline: "2026-12-31",
    posted_at: "2026-12-08T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("DRDO CHESS Hyderabad", "graduate technician apprentices", "hyderabad"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-hal-koraput-apprentice-2026",
    title: "HAL Engine Division Koraput — Apprenticeship Training (2026–27)",
    company_name: "Hindustan Aeronautics Limited (HAL)",
    summary_plain:
      "Apprenticeship training intake at HAL Engine Division, Koraput (Odisha) via NAPS portal. Register before the closing date and confirm exact trade requirements on hal-india.co.in.",
    apply_url: "https://hal-india.co.in",
    attribution_name: "Official Portal (HAL)",
    attribution_url: "https://hal-india.co.in",
    employment_type: "apprenticeship",
    work_mode: "onsite",
    field: "Aerospace & Manufacturing",
    industry: "Government / PSU",
    experience_level: "fresher",
    education_level: "diploma",
    passout_years: [],
    city: "Koraput",
    state: "Odisha",
    country_code: "IN",
    currency: "INR",
    pay_min: null,
    pay_max: null,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "See official HAL Koraput notice PDF",
      official_fee: "No fee (register on NAPS portal)",
      age_limit_note: "See official HAL notification",
      ad_number: "HAL Koraput 2026–27",
    },
    deadline: "2026-12-24",
    posted_at: "2026-12-05T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("HAL", "engine division koraput apprenticeship training 2026 27", "koraput"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-upsc-advt-15-2026-alc",
    title: "UPSC Advt. 15/2026 — Assistant Legislative Counsel (Group 'A')",
    company_name: "Union Public Service Commission (UPSC)",
    summary_plain:
      "8 permanent Group 'A' Gazetted vacancies (Pay Level-11, ₹67,700–₹2,08,700) in Ministry of Law & Justice. Requires Law degree + specified experience. Apply online on upsconline.nic.in by 18:00 hrs on Jan 1, 2027.",
    apply_url: "https://upsconline.nic.in",
    attribution_name: "Official Portal (UPSC)",
    attribution_url: "https://www.upsc.gov.in",
    employment_type: "gov_psu",
    work_mode: "onsite",
    field: "Legal & Civil Services",
    industry: "Government / PSU",
    experience_level: "senior",
    education_level: "ug",
    passout_years: [],
    city: "Delhi",
    state: "Delhi",
    country_code: "IN",
    currency: "INR",
    pay_min: 67700,
    pay_max: 208700,
    pay_period: "monthly",
    is_unpaid: false,
    is_gov_psu: true,
    gov_meta: {
      vacancies: "8 posts (UR 4, OBC 2, EWS 1, SC 1; incl. 1 PwBD)",
      official_fee: "₹25 (Female, SC, ST, PwBD exempted)",
      age_limit_note: "Max 40 yrs UR/EWS as on 01 Jan 2027 (relaxations apply)",
      ad_number: "Advt. No. 15/2026 (Vacancy No. 26121501212)",
    },
    deadline: "2027-01-01",
    posted_at: "2026-12-12T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("UPSC", "advt 15 2026 assistant legislative counsel", "delhi"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-ibps-junior-officers-2026",
    title: "IBPS Recruitment — Junior Officers (Clerical Grade, 43 Posts)",
    company_name: "Institute of Banking Personnel Selection (IBPS)",
    summary_plain:
      "43 Clerical Grade Junior Officer openings managed via IBPS portal (registration & fee payment open through Dec 31, 2026, 5:00 PM). Requires graduation (min 55%) and computer proficiency — verify full PDF on ibps.in.",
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
      vacancies: "43 posts",
      official_fee: "Check official IBPS PDF on ibps.in",
      age_limit_note: "22–35 yrs (see official notice)",
      ad_number: "IBPS Dec 2026 (Clerical Grade)",
    },
    deadline: "2026-12-31",
    posted_at: "2026-12-12T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("IBPS", "junior officers clerical grade 43 posts", "india"),
    listing_origin: "curated",
  },
  {
    source_id: "manual_gov",
    external_id: "gov-ibps-grade-a-csg-2026",
    title: "IBPS Portal — Officers in Grade 'A' (DR) General (CSG Cadre 2026)",
    company_name: "Institute of Banking Personnel Selection (IBPS)",
    summary_plain:
      "Online registration & fee payment for Officers in Grade 'A' (Direct Recruit) General in CSG Cadre (Panel Year 2026) closes Dec 24, 2026 (6:00 PM). Verify complete eligibility, vacancies, and fee details on ibps.in.",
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
      vacancies: "See official notification PDF on ibps.in",
      official_fee: "Check official IBPS PDF on ibps.in",
      age_limit_note: "See official notice",
      ad_number: "CSG Cadre Panel Year 2026",
    },
    deadline: "2026-12-24",
    posted_at: "2026-12-04T00:00:00.000Z",
    scam_flag: false,
    scam_reason: null,
    dedup_key: buildDedupKey("IBPS", "officers grade a dr general csg cadre 2026", "india"),
    listing_origin: "curated",
  },
];

async function main(): Promise<void> {
  loadEnvLocalIfPresent();
  const supabase = createSupabaseAdmin();

  // Remove the old [SAMPLE] placeholder rows first.
  const { error: delErr } = await supabase
    .from("listings")
    .delete()
    .eq("source_id", "manual_gov")
    .in("external_id", SAMPLE_IDS);
  if (delErr) {
    throw new Error(`Failed removing sample rows: ${delErr.message}`);
  }

  const nowIso = new Date().toISOString();
  const rows = ACTIVE_GOV_ROWS.map((r) => ({
    ...r,
    last_seen_at: nowIso,
    missing_runs_count: 0,
    status: "active",
  }));

  const { error: insErr } = await supabase
    .from("listings")
    .upsert(rows, { onConflict: "source_id,external_id" });
  if (insErr) {
    throw new Error(`Failed seeding active Gov/PSU rows: ${insErr.message}`);
  }

  console.log(
    `Removed ${SAMPLE_IDS.length} [SAMPLE] placeholders and seeded ${rows.length} active Gov/PSU notices.`
  );
}

main().catch((err) => {
  console.error("Active Gov/PSU seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
