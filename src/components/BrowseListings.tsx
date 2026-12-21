"use client";

import { useMemo, useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import type { PublicListing } from "@/types/listing";

const PAGE_SIZE = 20;

const EMPLOYMENT_OPTIONS = [
  { value: "all", label: "All types" },
  { value: "internship", label: "Internship" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "freelance", label: "Freelance" },
  { value: "contract", label: "Contract" },
  { value: "apprenticeship", label: "Apprenticeship" },
  { value: "graduate_trainee", label: "Graduate Trainee" },
  { value: "gov_psu", label: "Gov / PSU" },
];

const WORK_MODE_OPTIONS = [
  { value: "all", label: "All work modes" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];

const FRESHNESS_OPTIONS = [
  { value: "all", label: "Any time" },
  { value: "1", label: "Last 24 hours" },
  { value: "3", label: "Last 3 days" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
];

export function BrowseListings({
  initialListings,
  fetchedAtMs,
  errorMessage,
}: {
  initialListings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}) {
  const [query, setQuery] = useState("");
  const [exclude, setExclude] = useState("");
  const [employmentType, setEmploymentType] = useState("all");
  const [workMode, setWorkMode] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [freshnessDays, setFreshnessDays] = useState("all");
  const [paidOnly, setPaidOnly] = useState(false);
  const [govOnly, setGovOnly] = useState(false);
  const [page, setPage] = useState(1);

  const states = useMemo(() => {
    const set = new Set<string>();
    for (const l of initialListings) {
      if (l.state) set.add(l.state);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [initialListings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const excludeWords = exclude
      .split(",")
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    const maxAgeMs =
      freshnessDays === "all"
        ? null
        : Number(freshnessDays) * 24 * 60 * 60 * 1000;

    return initialListings.filter((l) => {
      if (employmentType !== "all" && l.employment_type !== employmentType) {
        return false;
      }
      if (workMode !== "all" && l.work_mode !== workMode) return false;
      if (stateFilter === "__remote__" && l.work_mode !== "remote") return false;
      if (
        stateFilter !== "all" &&
        stateFilter !== "__remote__" &&
        l.state !== stateFilter
      ) {
        return false;
      }
      if (paidOnly && l.is_unpaid) return false;
      if (govOnly && !l.is_gov_psu) return false;

      if (maxAgeMs !== null) {
        if (!l.posted_at) return false;
        const postedMs = new Date(l.posted_at).getTime();
        if (Number.isNaN(postedMs) || fetchedAtMs - postedMs > maxAgeMs) return false;
      }

      const haystack = [
        l.title,
        l.company_name,
        l.summary_plain,
        l.city ?? "",
        l.state ?? "",
        l.field ?? "",
        l.industry ?? "",
      ]
        .join(" ")
        .toLowerCase();

      if (q && !haystack.includes(q)) return false;
      if (excludeWords.some((word) => haystack.includes(word))) return false;
      return true;
    });
  }, [
    initialListings,
    fetchedAtMs,
    query,
    exclude,
    employmentType,
    workMode,
    stateFilter,
    freshnessDays,
    paidOnly,
    govOnly,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function resetFilters() {
    setQuery("");
    setExclude("");
    setEmploymentType("all");
    setWorkMode("all");
    setStateFilter("all");
    setFreshnessDays("all");
    setPaidOnly(false);
    setGovOnly(false);
    setPage(1);
  }

  const hasActiveFilters =
    query ||
    exclude ||
    employmentType !== "all" ||
    workMode !== "all" ||
    stateFilter !== "all" ||
    freshnessDays !== "all" ||
    paidOnly ||
    govOnly;

  return (
    <div>
      {errorMessage && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Filters panel */}
      <section
        aria-label="Filter opportunities"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="search-input"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Search role, skill, company, or city
            </label>
            <input
              id="search-input"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. intern, marketing, Bengaluru, Python…"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="exclude-input"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Exclude words (comma-separated)
            </label>
            <input
              id="exclude-input"
              type="text"
              value={exclude}
              onChange={(e) => {
                setExclude(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. telecalling, commission, senior"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="type-select"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Opportunity type
            </label>
            <select
              id="type-select"
              value={employmentType}
              onChange={(e) => {
                setEmploymentType(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            >
              {EMPLOYMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="mode-select"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Work mode
            </label>
            <select
              id="mode-select"
              value={workMode}
              onChange={(e) => {
                setWorkMode(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            >
              {WORK_MODE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="state-select"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              State / Location
            </label>
            <select
              id="state-select"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            >
              <option value="all">All India</option>
              <option value="__remote__">Remote only</option>
              {states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="freshness-select"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Posted within
            </label>
            <select
              id="freshness-select"
              value={freshnessDays}
              onChange={(e) => {
                setFreshnessDays(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            >
              {FRESHNESS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={paidOnly}
                onChange={(e) => {
                  setPaidOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Paid only (hide unpaid)
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={govOnly}
                onChange={(e) => {
                  setGovOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              Gov / PSU only
            </label>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">
              Showing{" "}
              <strong className="font-semibold text-slate-900">
                {filtered.length}
              </strong>{" "}
              of {initialListings.length}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results list */}
      <div className="mt-6 space-y-4">
        {pageItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-base font-medium text-slate-900">
              No matching opportunities found.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing a filter, loosening your search words, or toggling off
              “Gov / PSU only”.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          pageItems.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="mt-8 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="min-h-[38px] rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Previous
          </button>

          <span className="text-sm text-slate-600">
            Page <strong className="text-slate-900">{safePage}</strong> of{" "}
            {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="min-h-[38px] rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next →
          </button>
        </nav>
      )}
    </div>
  );
}
