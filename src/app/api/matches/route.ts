import { NextResponse, type NextRequest } from "next/server";
import { getIndexedCatalog } from "@/lib/listingsQuery";
import { scoreListingForPreferences } from "@/lib/matching";
import type { UserPreferences } from "@/types/user";

function toStringArray(input: unknown, max = 30): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((v): v is string => typeof v === "string")
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, max);
}

function toYearArray(input: unknown): number[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 2018 && n <= 2031)
    .slice(0, 12);
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const rawPrefs = (body.prefs ?? {}) as Record<string, unknown>;
  const govPref =
    rawPrefs.gov_psu_preference === "only" || rawPrefs.gov_psu_preference === "exclude"
      ? rawPrefs.gov_psu_preference
      : "include";

  const prefs: UserPreferences = {
    include_keywords: toStringArray(rawPrefs.include_keywords),
    exclude_keywords: toStringArray(rawPrefs.exclude_keywords),
    preferred_fields: toStringArray(rawPrefs.preferred_fields),
    preferred_branches: toStringArray(rawPrefs.preferred_branches, 15),
    preferred_types: toStringArray(rawPrefs.preferred_types, 12),
    preferred_work_modes: toStringArray(rawPrefs.preferred_work_modes, 6),
    preferred_states: toStringArray(rawPrefs.preferred_states, 30),
    preferred_experience: toStringArray(rawPrefs.preferred_experience, 8),
    preferred_passout_years: toYearArray(rawPrefs.preferred_passout_years),
    paid_only: Boolean(rawPrefs.paid_only),
    include_not_disclosed_pay: rawPrefs.include_not_disclosed_pay !== false,
    gov_psu_preference: govPref,
  };

  const hiddenIds = new Set(toStringArray(body.hiddenIds, 300));
  const pageNum = Math.max(1, Math.floor(Number(body.page ?? 1) || 1));
  const pageSize = Math.min(Math.max(1, Math.floor(Number(body.pageSize ?? 20) || 20)), 50);

  const { indexed, fetchedAtMs, errorMessage } = await getIndexedCatalog();
  if (errorMessage) {
    return NextResponse.json({ error: errorMessage }, { status: 503 });
  }

  const scored = [];
  for (const item of indexed) {
    if (hiddenIds.has(item.listing.id)) continue;
    const score = scoreListingForPreferences(item.listing, prefs, fetchedAtMs);
    if (score !== null) {
      scored.push({ listing: item.listing, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);

  const total = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(pageNum, totalPages);
  const start = (safePage - 1) * pageSize;

  return NextResponse.json(
    {
      items: scored.slice(start, start + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
      fetchedAtMs,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
