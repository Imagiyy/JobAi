import { NextResponse, type NextRequest } from "next/server";
import type { BrowseSort } from "@/lib/browseEngine";
import { queryBrowsePage } from "@/lib/listingsQuery";

const VALID_SORTS = new Set<BrowseSort>([
  "newest",
  "deadline",
  "student_first",
  "pay_first",
  "company_asc",
]);

function readMultiParam(sp: URLSearchParams, key: string, max = 30): string[] {
  return Array.from(
    new Set(
      sp
        .getAll(key)
        .map((v) => v.trim())
        .filter((v) => v && v !== "all")
    )
  ).slice(0, max);
}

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

  const pageNum = Number.parseInt(sp.get("page") ?? "1", 10);
  const pageSizeNum = Number.parseInt(sp.get("pageSize") ?? "20", 10);

  const passoutYears = readMultiParam(sp, "batch", 12)
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isInteger(n) && n >= 2018 && n <= 2031);

  const { result, errorMessage } = await queryBrowsePage({
    q: (sp.get("q") ?? "").slice(0, 120),
    exclude: (sp.get("exclude") ?? "").slice(0, 200),
    employmentTypes: readMultiParam(sp, "type", 12),
    domains: readMultiParam(sp, "domain", 20),
    branches: readMultiParam(sp, "branch", 15),
    experiences: readMultiParam(sp, "exp", 8),
    workModes: readMultiParam(sp, "mode", 6),
    states: readMultiParam(sp, "state", 35),
    freshnessDays: sp.get("fresh") ?? "all",
    passoutYears,
    includeUnlistedBatch: sp.get("unlisted") !== "0",
    paidOnly: sp.get("paid") === "1",
    govOnly: sp.get("gov") === "1",
    sort,
    page: Number.isFinite(pageNum) ? pageNum : 1,
    pageSize: Number.isFinite(pageSizeNum) ? pageSizeNum : 20,
    hiddenIds,
  });

  if (errorMessage) {
    return NextResponse.json({ error: errorMessage }, { status: 503 });
  }

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": hiddenIds
        ? "private, no-store"
        : "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
