import { NextResponse, type NextRequest } from "next/server";
import { filterAndSortListings, type BrowseSort } from "@/lib/browseEngine";
import { getIndexedCatalog } from "@/lib/listingsQuery";

const VALID_SORTS = new Set<BrowseSort>([
  "newest",
  "deadline",
  "student_first",
  "pay_first",
  "company_asc",
]);

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const sortRaw = (sp.get("sort") ?? "newest") as BrowseSort;
  const sort: BrowseSort = VALID_SORTS.has(sortRaw) ? sortRaw : "newest";

  const hiddenParam = (sp.get("hidden") ?? "").trim();
  const hiddenIds = hiddenParam
    ? new Set(
        hiddenParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 200)
      )
    : undefined;

  const { indexed, facets, fetchedAtMs, errorMessage } = await getIndexedCatalog();
  if (errorMessage) {
    return NextResponse.json({ error: errorMessage }, { status: 503 });
  }

  const pageNum = Number.parseInt(sp.get("page") ?? "1", 10);
  const pageSizeNum = Number.parseInt(sp.get("pageSize") ?? "20", 10);

  const result = filterAndSortListings(
    indexed,
    facets,
    {
      q: (sp.get("q") ?? "").slice(0, 120),
      exclude: (sp.get("exclude") ?? "").slice(0, 200),
      employmentType: sp.get("type") ?? "all",
      domain: sp.get("domain") ?? "all",
      branch: sp.get("branch") ?? "all",
      experience: sp.get("exp") ?? "all",
      workMode: sp.get("mode") ?? "all",
      state: sp.get("state") ?? "all",
      freshnessDays: sp.get("fresh") ?? "all",
      passoutYear: sp.get("batch") ?? "all",
      includeUnlistedBatch: sp.get("unlisted") !== "0",
      paidOnly: sp.get("paid") === "1",
      govOnly: sp.get("gov") === "1",
      sort,
      page: Number.isFinite(pageNum) ? pageNum : 1,
      pageSize: Number.isFinite(pageSizeNum) ? pageSizeNum : 20,
      hiddenIds,
    },
    fetchedAtMs
  );

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": hiddenIds
        ? "private, no-store"
        : "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
