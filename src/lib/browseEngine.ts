import {
  CANONICAL_DOMAINS,
  ENGINEERING_BRANCHES,
  extractBranches,
  getCanonicalDomain,
} from "@/lib/fields";
import type { PublicListing } from "@/types/listing";

export type BrowseSort =
  | "newest"
  | "deadline"
  | "student_first"
  | "pay_first"
  | "company_asc";

export interface IndexedListing {
  listing: PublicListing;
  domain: string;
  branches: string[];
  haystack: string;
  postedMs: number | null;
  deadlineMs: number | null;
}

export interface BrowseFilterParams {
  q?: string;
  exclude?: string;
  employmentTypes?: string[];
  domains?: string[];
  branches?: string[];
  experiences?: string[];
  workModes?: string[];
  states?: string[];
  freshnessDays?: string;
  passoutYears?: number[];
  includeUnlistedBatch?: boolean;
  paidOnly?: boolean;
  govOnly?: boolean;
  sort?: BrowseSort;
  page?: number;
  pageSize?: number;
  hiddenIds?: Set<string>;
}

export interface FacetCount {
  value: string;
  count: number;
}

export interface BrowseFacets {
  totalAll: number;
  companyCount: number;
  states: string[];
  domains: FacetCount[];
  branches: FacetCount[];
}

export interface BrowsePageResult {
  items: PublicListing[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  fetchedAtMs: number;
  facets: BrowseFacets;
}

export function indexCatalogListings(listings: PublicListing[]): {
  indexed: IndexedListing[];
  facets: BrowseFacets;
} {
  const domainCounts = new Map<string, number>();
  const branchCounts = new Map<string, number>();
  const statesSet = new Set<string>();
  const companiesSet = new Set<string>();

  const indexed: IndexedListing[] = listings.map((raw) => {
    const domain = getCanonicalDomain(raw);
    const branches =
      raw.branches && raw.branches.length > 0
        ? raw.branches
        : extractBranches(raw.title, raw.summary_plain, raw.field);

    const listing: PublicListing = {
      ...raw,
      canonical_domain: domain,
      branches,
    };

    domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + 1);
    for (const b of branches) {
      branchCounts.set(b, (branchCounts.get(b) ?? 0) + 1);
    }
    if (raw.state) statesSet.add(raw.state);
    companiesSet.add(raw.company_name);

    const postedMs = raw.posted_at ? new Date(raw.posted_at).getTime() : null;
    const deadlineMs = raw.deadline ? new Date(raw.deadline).getTime() : null;

    return {
      listing,
      domain,
      branches,
      haystack: [
        raw.title,
        raw.company_name,
        raw.summary_plain,
        raw.city ?? "",
        raw.state ?? "",
        raw.field ?? "",
        domain,
        branches.join(" "),
      ]
        .join(" ")
        .toLowerCase(),
      postedMs: postedMs !== null && !Number.isNaN(postedMs) ? postedMs : null,
      deadlineMs:
        deadlineMs !== null && !Number.isNaN(deadlineMs) ? deadlineMs : null,
    };
  });

  return {
    indexed,
    facets: {
      totalAll: indexed.length,
      companyCount: companiesSet.size,
      states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
      domains: CANONICAL_DOMAINS.filter((d) => (domainCounts.get(d) ?? 0) > 0).map(
        (d) => ({ value: d, count: domainCounts.get(d) ?? 0 })
      ),
      branches: ENGINEERING_BRANCHES.filter(
        (b) => (branchCounts.get(b) ?? 0) > 0
      ).map((b) => ({ value: b, count: branchCounts.get(b) ?? 0 })),
    },
  };
}

function studentPriorityRank(listing: PublicListing): number {
  if (listing.employment_type === "internship") return 0;
  if (listing.employment_type === "apprenticeship") return 1;
  if (listing.employment_type === "graduate_trainee") return 2;
  if (listing.experience_level === "student") return 3;
  if (listing.experience_level === "fresher") return 4;
  if (listing.experience_level === "junior") return 5;
  if (listing.is_gov_psu) return 6;
  return 7;
}

export function filterAndSortListings(
  indexed: IndexedListing[],
  facets: BrowseFacets,
  params: BrowseFilterParams,
  fetchedAtMs: number
): BrowsePageResult {
  const q = (params.q ?? "").trim().toLowerCase();
  const excludeWords = (params.exclude ?? "")
    .split(",")
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  const employmentTypes = (params.employmentTypes ?? []).filter((v) => v && v !== "all");
  const domains = (params.domains ?? []).filter((v) => v && v !== "all");
  const branches = (params.branches ?? []).filter((v) => v && v !== "all");
  const experiences = (params.experiences ?? []).filter((v) => v && v !== "all");
  const workModes = (params.workModes ?? []).filter((v) => v && v !== "all");
  const states = (params.states ?? []).filter((v) => v && v !== "all");
  const wantRemoteState = states.includes("__remote__");
  const passoutYears = (params.passoutYears ?? []).filter(
    (y) => Number.isInteger(y) && y >= 2018 && y <= 2031
  );
  const freshnessDays = params.freshnessDays || "all";
  const includeUnlistedBatch = params.includeUnlistedBatch !== false;
  const paidOnly = Boolean(params.paidOnly);
  const govOnly = Boolean(params.govOnly);
  const sort: BrowseSort = params.sort || "newest";
  const pageSize = Math.min(Math.max(1, Math.floor(params.pageSize ?? 20)), 50);
  const maxAgeMs =
    freshnessDays === "all" || !/^\d+$/.test(freshnessDays)
      ? null
      : Number(freshnessDays) * 24 * 60 * 60 * 1000;

  const filtered = indexed.filter((item) => {
    const l = item.listing;
    if (params.hiddenIds?.has(l.id)) return false;
    if (
      employmentTypes.length > 0 &&
      !employmentTypes.includes(l.employment_type)
    ) {
      return false;
    }
    if (domains.length > 0 && !domains.includes(item.domain)) return false;
    if (
      branches.length > 0 &&
      !branches.some((b) => item.branches.includes(b))
    ) {
      return false;
    }
    if (experiences.length > 0 && !experiences.includes(l.experience_level)) {
      return false;
    }
    if (workModes.length > 0 && !workModes.includes(l.work_mode)) return false;
    if (states.length > 0) {
      const matchedRemote = wantRemoteState && l.work_mode === "remote";
      const matchedState = l.state !== null && states.includes(l.state);
      if (!matchedRemote && !matchedState) return false;
    }
    if (paidOnly && l.is_unpaid) return false;
    if (govOnly && !l.is_gov_psu) return false;

    if (passoutYears.length > 0) {
      const years = l.passout_years ?? [];
      if (years.length === 0) {
        if (!includeUnlistedBatch) return false;
      } else if (!years.some((y) => passoutYears.includes(y))) {
        return false;
      }
    }

    if (maxAgeMs !== null) {
      if (item.postedMs === null || fetchedAtMs - item.postedMs > maxAgeMs) {
        return false;
      }
    }

    if (q && !item.haystack.includes(q)) return false;
    if (excludeWords.some((word) => item.haystack.includes(word))) return false;
    return true;
  });

  if (sort === "deadline") {
    filtered.sort((a, b) => {
      if (a.deadlineMs !== null && b.deadlineMs !== null) {
        return a.deadlineMs - b.deadlineMs;
      }
      if (a.deadlineMs !== null) return -1;
      if (b.deadlineMs !== null) return 1;
      return (b.postedMs ?? 0) - (a.postedMs ?? 0);
    });
  } else if (sort === "student_first") {
    filtered.sort((a, b) => {
      const diff = studentPriorityRank(a.listing) - studentPriorityRank(b.listing);
      if (diff !== 0) return diff;
      return (b.postedMs ?? 0) - (a.postedMs ?? 0);
    });
  } else if (sort === "pay_first") {
    filtered.sort((a, b) => {
      const aHas =
        !a.listing.is_unpaid &&
        (a.listing.pay_min !== null || a.listing.pay_max !== null);
      const bHas =
        !b.listing.is_unpaid &&
        (b.listing.pay_min !== null || b.listing.pay_max !== null);
      if (aHas !== bHas) return aHas ? -1 : 1;
      const aVal = a.listing.pay_max ?? a.listing.pay_min ?? 0;
      const bVal = b.listing.pay_max ?? b.listing.pay_min ?? 0;
      if (bVal !== aVal) return bVal - aVal;
      return (b.postedMs ?? 0) - (a.postedMs ?? 0);
    });
  } else if (sort === "company_asc") {
    filtered.sort(
      (a, b) =>
        a.listing.company_name.localeCompare(b.listing.company_name) ||
        a.listing.title.localeCompare(b.listing.title)
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, Math.floor(params.page ?? 1)), totalPages);
  const start = (safePage - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((x) => x.listing);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    fetchedAtMs,
    facets,
  };
}
