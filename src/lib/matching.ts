import { extractBranches, getCanonicalDomain } from "@/lib/fields";
import type { PublicListing } from "@/types/listing";
import type { UserPreferences } from "@/types/user";

const DIRECT_SOURCES = new Set([
  "greenhouse",
  "lever",
  "ashby",
  "smartrecruiters",
  "workable",
  "workday",
  "eightfold",
  "oracle_hcm",
  "phenom",
  "amazon_jobs",
  "manual_gov",
]);

/**
 * Transparent 0–100 relevance scoring:
 * - Title / include-keyword match: up to +40
 * - State / field / branch match: +20
 * - Freshness (<48h +15, <7d +8)
 * - Clear pay listed: +10
 * - Direct ATS or official Gov/PSU source: +10
 * Returns null if a hard preference rule excludes the listing.
 */
export function scoreListingForPreferences(
  listing: PublicListing,
  prefs: UserPreferences,
  nowMs: number
): number | null {
  if (prefs.paid_only && listing.is_unpaid) return null;
  if (
    !prefs.include_not_disclosed_pay &&
    !listing.is_unpaid &&
    listing.pay_min === null &&
    listing.pay_max === null
  ) {
    return null;
  }
  if (prefs.gov_psu_preference === "only" && !listing.is_gov_psu) return null;
  if (prefs.gov_psu_preference === "exclude" && listing.is_gov_psu) return null;

  if (
    prefs.preferred_types.length > 0 &&
    !prefs.preferred_types.includes(listing.employment_type)
  ) {
    return null;
  }
  if (
    prefs.preferred_work_modes.length > 0 &&
    !prefs.preferred_work_modes.includes(listing.work_mode)
  ) {
    return null;
  }
  if (
    prefs.preferred_experience.length > 0 &&
    listing.experience_level !== "any" &&
    !prefs.preferred_experience.includes(listing.experience_level)
  ) {
    return null;
  }
  const prefYears = prefs.preferred_passout_years ?? [];
  const listingYears = listing.passout_years ?? [];
  if (
    prefYears.length > 0 &&
    listingYears.length > 0 &&
    !listingYears.some((y) => prefYears.includes(y))
  ) {
    return null;
  }
  const prefBranches = prefs.preferred_branches ?? [];
  const listingBranches =
    listing.branches && listing.branches.length > 0
      ? listing.branches
      : extractBranches(listing.title, listing.summary_plain, listing.field);
  if (
    prefBranches.length > 0 &&
    listingBranches.length > 0 &&
    !listingBranches.some((b) =>
      prefBranches.some((pb) => pb.toLowerCase() === b.toLowerCase())
    )
  ) {
    return null;
  }
  if (
    prefs.preferred_states.length > 0 &&
    listing.work_mode !== "remote" &&
    (!listing.state ||
      !prefs.preferred_states.some(
        (s) => s.toLowerCase() === listing.state!.toLowerCase()
      ))
  ) {
    return null;
  }

  const domain = getCanonicalDomain(listing);
  const haystack = [
    listing.title,
    listing.company_name,
    listing.summary_plain,
    listing.field ?? "",
    domain,
    listing.city ?? "",
    listing.state ?? "",
    listingBranches.join(" "),
  ]
    .join(" ")
    .toLowerCase();

  for (const ex of prefs.exclude_keywords) {
    const w = ex.trim().toLowerCase();
    if (w && haystack.includes(w)) return null;
  }

  let score = 5;

  // Include keywords (up to +40).
  const includes = prefs.include_keywords
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  if (includes.length > 0) {
    const titleLower = listing.title.toLowerCase();
    let matched = 0;
    let titleHits = 0;
    for (const kw of includes) {
      if (haystack.includes(kw)) {
        matched++;
        if (titleLower.includes(kw)) titleHits++;
      }
    }
    if (matched === 0) return null;
    score += Math.min(40, Math.round((matched / includes.length) * 28) + titleHits * 6);
  } else {
    score += 20;
  }

  // State, field/domain, or branch match (+20).
  const stateHit =
    prefs.preferred_states.length > 0 &&
    listing.state !== null &&
    prefs.preferred_states.some(
      (s) => s.toLowerCase() === listing.state!.toLowerCase()
    );
  const fieldHaystack = `${listing.field ?? ""} ${domain} ${listing.industry ?? ""}`.toLowerCase();
  const fieldHit =
    prefs.preferred_fields.length > 0 &&
    prefs.preferred_fields.some((f) => fieldHaystack.includes(f.toLowerCase()));
  const branchHit =
    prefBranches.length > 0 &&
    listingBranches.some((b) =>
      prefBranches.some((pb) => pb.toLowerCase() === b.toLowerCase())
    );
  if (stateHit || fieldHit || branchHit) score += 20;

  // Freshness (+15 / +8).
  if (listing.posted_at) {
    const ageHours = (nowMs - new Date(listing.posted_at).getTime()) / 3600000;
    if (ageHours >= 0 && ageHours <= 48) score += 15;
    else if (ageHours > 48 && ageHours <= 24 * 7) score += 8;
  }

  // Pay clarity (+10).
  if (listing.pay_min !== null || listing.pay_max !== null) score += 10;

  // Direct ATS or official Gov/PSU source (+10).
  if (DIRECT_SOURCES.has(listing.source_id)) score += 10;

  return Math.min(100, Math.max(0, score));
}
