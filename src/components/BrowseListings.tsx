"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import { scoreListingForPreferences } from "@/lib/matching";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import type { PublicListing } from "@/types/listing";
import type {
  ReportReason,
  TrackerStatus,
  UserListingAction,
  UserPreferences,
} from "@/types/user";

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

const PASSOUT_YEAR_OPTIONS = ["2024", "2025", "2026", "2027", "2028", "2029"];

export function BrowseListings({
  initialListings,
  fetchedAtMs,
  errorMessage,
}: {
  initialListings: PublicListing[];
  fetchedAtMs: number;
  errorMessage: string | null;
}) {
  const [tab, setTab] = useState<"all" | "matches">("all");
  const [query, setQuery] = useState("");
  const [exclude, setExclude] = useState("");
  const [employmentType, setEmploymentType] = useState("all");
  const [workMode, setWorkMode] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [freshnessDays, setFreshnessDays] = useState("all");
  const [passoutYear, setPassoutYear] = useState("all");
  const [includeUnlistedBatch, setIncludeUnlistedBatch] = useState(true);
  const [paidOnly, setPaidOnly] = useState(false);
  const [govOnly, setGovOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [userId, setUserId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [actionsMap, setActionsMap] = useState<Record<string, UserListingAction>>({});
  const [toast, setToast] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<PublicListing | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>("scam_fee");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let mounted = true;

    async function loadUserState(uid: string) {
      let prefRes = await supabase!
        .from("user_preferences")
        .select(
          "include_keywords, exclude_keywords, preferred_fields, preferred_types, preferred_work_modes, preferred_states, preferred_experience, preferred_passout_years, paid_only, include_not_disclosed_pay, gov_psu_preference"
        )
        .eq("user_id", uid)
        .maybeSingle();

      // Zero-downtime fallback before migration 004_passout_year.sql is applied.
      if (prefRes.error?.code === "42703") {
        prefRes = await supabase!
          .from("user_preferences")
          .select(
            "include_keywords, exclude_keywords, preferred_fields, preferred_types, preferred_work_modes, preferred_states, preferred_experience, paid_only, include_not_disclosed_pay, gov_psu_preference"
          )
          .eq("user_id", uid)
          .maybeSingle();
      }

      const actRes = await supabase!
        .from("user_listing_actions")
        .select("listing_id, is_bookmarked, is_hidden, tracker_status, applied_at, note")
        .eq("user_id", uid);

      // Keep fallback variable cleanly typed as UserPreferences.
      if (!mounted) return;
      if (prefRes.data) setPrefs(prefRes.data as unknown as UserPreferences);
      if (actRes.data) {
        const nextMap: Record<string, UserListingAction> = {};
        for (const row of actRes.data as UserListingAction[]) {
          nextMap[row.listing_id] = row;
        }
        setActionsMap(nextMap);
      }
    }

    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) loadUserState(uid);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (uid) loadUserState(uid);
      else {
        setPrefs(null);
        setActionsMap({});
        setTab("all");
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }

  function requireSignIn(actionName: string): boolean {
    if (!userId) {
      flash(`Click “Continue with Google” in the top bar to ${actionName}.`);
      return false;
    }
    return true;
  }

  async function upsertAction(
    listingId: string,
    patch: Partial<Omit<UserListingAction, "listing_id">>
  ) {
    if (!requireSignIn("save or track opportunities")) return;
    const supabase = getSupabaseBrowser();
    if (!supabase || !userId) return;

    const existing: UserListingAction = actionsMap[listingId] ?? {
      listing_id: listingId,
      is_bookmarked: false,
      is_hidden: false,
      tracker_status: "none",
      applied_at: null,
      note: "",
    };
    const next: UserListingAction = { ...existing, ...patch };
    setActionsMap((prev) => ({ ...prev, [listingId]: next }));

    const { error } = await supabase.from("user_listing_actions").upsert(
      { user_id: userId, ...next },
      { onConflict: "user_id,listing_id" }
    );
    if (error) {
      setActionsMap((prev) => ({ ...prev, [listingId]: existing }));
      flash("Could not save yet — confirm you completed the 18+ consent check.");
    }
  }

  async function handleToggleBookmark(listingId: string) {
    const cur = actionsMap[listingId]?.is_bookmarked ?? false;
    const curStatus = actionsMap[listingId]?.tracker_status ?? "none";
    await upsertAction(listingId, {
      is_bookmarked: !cur,
      tracker_status: !cur && curStatus === "none" ? "saved" : curStatus,
    });
    if (userId) flash(!cur ? "Saved to My Tracker." : "Removed bookmark.");
  }

  async function handleToggleHide(listingId: string) {
    const cur = actionsMap[listingId]?.is_hidden ?? false;
    await upsertAction(listingId, { is_hidden: !cur });
    if (userId) flash("Listing hidden from Browse.");
  }

  async function handleStatusChange(listingId: string, status: TrackerStatus) {
    const appliedAt =
      status === "applied" && !actionsMap[listingId]?.applied_at
        ? new Date().toISOString().slice(0, 10)
        : actionsMap[listingId]?.applied_at ?? null;
    await upsertAction(listingId, {
      tracker_status: status,
      applied_at: appliedAt,
      is_bookmarked: status !== "none" ? true : actionsMap[listingId]?.is_bookmarked ?? false,
    });
    if (userId) flash(`Status updated to ${status}.`);
  }

  async function handleSubmitReport() {
    if (!reportTarget || !requireSignIn("report a listing")) return;
    const supabase = getSupabaseBrowser();
    if (!supabase || !userId) return;

    setSubmittingReport(true);
    const { error } = await supabase.from("listing_reports").insert({
      listing_id: reportTarget.id,
      reporter_user_id: userId,
      reason: reportReason,
      details: reportDetails.trim().slice(0, 500),
    });
    setSubmittingReport(false);

    if (error) {
      if (error.code === "23505") {
        flash("You already reported this listing — thanks for helping!");
      } else {
        flash("Could not submit report yet.");
      }
    } else {
      flash("Report submitted — thank you for keeping students safe.");
    }
    setReportTarget(null);
    setReportDetails("");
  }

  const states = useMemo(() => {
    const set = new Set<string>();
    for (const l of initialListings) {
      if (l.state) set.add(l.state);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [initialListings]);

  const results = useMemo(() => {
    if (tab === "matches") {
      if (!prefs) return [] as Array<{ listing: PublicListing; score: number | null }>;
      const scored: Array<{ listing: PublicListing; score: number }> = [];
      for (const l of initialListings) {
        if (actionsMap[l.id]?.is_hidden) continue;
        const score = scoreListingForPreferences(l, prefs, fetchedAtMs);
        if (score !== null) scored.push({ listing: l, score });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored;
    }

    const q = query.trim().toLowerCase();
    const excludeWords = exclude
      .split(",")
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    const maxAgeMs =
      freshnessDays === "all"
        ? null
        : Number(freshnessDays) * 24 * 60 * 60 * 1000;

    return initialListings
      .filter((l) => {
        if (actionsMap[l.id]?.is_hidden) return false;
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

        if (passoutYear !== "all") {
          const years = l.passout_years ?? [];
          if (years.length === 0) {
            if (!includeUnlistedBatch) return false;
          } else if (!years.includes(Number(passoutYear))) {
            return false;
          }
        }

        if (maxAgeMs !== null) {
          if (!l.posted_at) return false;
          const postedMs = new Date(l.posted_at).getTime();
          if (Number.isNaN(postedMs) || fetchedAtMs - postedMs > maxAgeMs) {
            return false;
          }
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
      })
      .map((listing) => ({ listing, score: null }));
  }, [
    tab,
    prefs,
    actionsMap,
    initialListings,
    fetchedAtMs,
    query,
    exclude,
    employmentType,
    workMode,
    stateFilter,
    freshnessDays,
    passoutYear,
    includeUnlistedBatch,
    paidOnly,
    govOnly,
  ]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = results.slice(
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
    setPassoutYear("all");
    setIncludeUnlistedBatch(true);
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
    passoutYear !== "all" ||
    paidOnly ||
    govOnly;

  return (
    <div>
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {errorMessage && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Browse vs My Matches tab bar */}
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setTab("all");
            setPage(1);
          }}
          className={`min-h-[38px] rounded-lg px-4 py-1.5 text-sm font-medium transition ${
            tab === "all"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          All Opportunities ({initialListings.length})
        </button>

        <button
          type="button"
          onClick={() => {
            if (!requireSignIn("view personalized My Matches")) return;
            setTab("matches");
            setPage(1);
          }}
          className={`min-h-[38px] rounded-lg px-4 py-1.5 text-sm font-medium transition ${
            tab === "matches"
              ? "bg-indigo-600 text-white"
              : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          My Matches
        </button>
      </div>

      {/* Filters panel (Browse tab) */}
      {tab === "all" ? (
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
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                Batch
                <select
                  aria-label="Passout year"
                  value={passoutYear}
                  onChange={(e) => {
                    setPassoutYear(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                >
                  <option value="all">All years</option>
                  {PASSOUT_YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>

              {passoutYear !== "all" && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={includeUnlistedBatch}
                    onChange={(e) => {
                      setIncludeUnlistedBatch(e.target.checked);
                      setPage(1);
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  Include unlisted
                </label>
              )}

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
                  {results.length}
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
      ) : (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
          {prefs ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing <strong>{results.length}</strong> ranked matches based on
                your saved preferences.
              </span>
              <Link href="/settings" className="font-medium underline">
                Edit preferences
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Set your saved preferences once to power My Matches.</span>
              <Link
                href="/settings"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Set preferences
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Results list */}
      <div className="mt-6 space-y-4">
        {pageItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-base font-medium text-slate-900">
              {tab === "matches"
                ? "No matches yet."
                : "No matching opportunities found."}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {tab === "matches"
                ? "Try broadening your saved keywords or states in Preferences."
                : "Try clearing a filter or loosening your search words."}
            </p>
          </div>
        ) : (
          pageItems.map(({ listing, score }) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              matchScore={score}
              action={actionsMap[listing.id]}
              onToggleBookmark={handleToggleBookmark}
              onToggleHide={handleToggleHide}
              onStatusChange={handleStatusChange}
              onReport={(l) => setReportTarget(l)}
            />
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

      {/* Report modal */}
      {reportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="report-title" className="text-lg font-semibold text-slate-900">
              Report listing
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {reportTarget.title} · {reportTarget.company_name}
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Listings flagged as a <strong>scam / fee-charging role</strong> by
              2 or more signed-in users are automatically hidden until reviewed.
            </p>

            <label className="mt-4 block text-xs font-medium text-slate-700">
              Reason
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="scam_fee">Scam / asks for money or fee</option>
                <option value="broken_link">Broken / 404 link</option>
                <option value="expired">Role already closed</option>
                <option value="duplicate">Duplicate posting</option>
                <option value="other">Other issue</option>
              </select>
            </label>

            <label className="mt-3 block text-xs font-medium text-slate-700">
              Short note (optional)
              <textarea
                rows={3}
                maxLength={500}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Briefly describe what looked wrong…"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReport}
                onClick={handleSubmitReport}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {submittingReport ? "Sending…" : "Submit report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
