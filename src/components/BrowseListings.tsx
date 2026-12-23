"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import {
  MultiSelectDropdown,
  type MultiSelectOption,
} from "@/components/MultiSelectDropdown";
import type { BrowsePageResult, BrowseSort } from "@/lib/browseEngine";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import type { PublicListing } from "@/types/listing";
import type {
  ReportReason,
  TrackerStatus,
  UserListingAction,
  UserPreferences,
} from "@/types/user";

const EMPLOYMENT_OPTIONS: MultiSelectOption[] = [
  { value: "internship", label: "Internship" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "freelance", label: "Freelance" },
  { value: "contract", label: "Contract" },
  { value: "apprenticeship", label: "Apprenticeship" },
  { value: "graduate_trainee", label: "Graduate Trainee" },
  { value: "gov_psu", label: "Gov / PSU" },
];

const WORK_MODE_OPTIONS: MultiSelectOption[] = [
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

const EXPERIENCE_OPTIONS: MultiSelectOption[] = [
  { value: "student", label: "Student / Intern" },
  { value: "fresher", label: "Fresher (0–1 yr)" },
  { value: "junior", label: "Junior (1–3 yrs)" },
  { value: "mid", label: "Mid (3–5 yrs)" },
  { value: "senior", label: "Senior (5+ yrs)" },
];

const SORT_OPTIONS: Array<{ value: BrowseSort; label: string }> = [
  { value: "newest", label: "Newest (Gov pinned)" },
  { value: "deadline", label: "Deadline soonest" },
  { value: "student_first", label: "Intern & Fresher first" },
  { value: "pay_first", label: "Pay disclosed first" },
  { value: "company_asc", label: "Company A–Z" },
];

const PASSOUT_YEAR_OPTIONS: MultiSelectOption[] = [
  "2024",
  "2025",
  "2026",
  "2027",
  "2028",
  "2029",
].map((y) => ({ value: y, label: y }));

interface MatchItem {
  listing: PublicListing;
  score: number;
}

function readCleanMultiParam(sp: URLSearchParams, key: string): string[] {
  return Array.from(
    new Set(
      sp
        .getAll(key)
        .map((v) => v.trim())
        .filter((v) => v && v !== "all")
    )
  );
}

function appendMultiParam(sp: URLSearchParams, key: string, values: string[]) {
  for (const v of values) sp.append(key, v);
}

export function BrowseListings({
  initialPage,
  errorMessage,
}: {
  initialPage: BrowsePageResult;
  errorMessage: string | null;
}) {
  const [tab, setTab] = useState<"all" | "matches">("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [exclude, setExclude] = useState("");
  const [debouncedExclude, setDebouncedExclude] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [selectedExperiences, setSelectedExperiences] = useState<string[]>([]);
  const [selectedWorkModes, setSelectedWorkModes] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedPassoutYears, setSelectedPassoutYears] = useState<string[]>([]);
  const [freshnessDays, setFreshnessDays] = useState("all");
  const [includeUnlistedBatch, setIncludeUnlistedBatch] = useState(false);
  const [paidOnly, setPaidOnly] = useState(false);
  const [govOnly, setGovOnly] = useState(false);
  const [sort, setSort] = useState<BrowseSort>("newest");
  const [page, setPage] = useState(1);
  const [urlHydrated, setUrlHydrated] = useState(false);

  const [browseResult, setBrowseResult] = useState<BrowsePageResult>(initialPage);
  const [loadingPage, setLoadingPage] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(errorMessage);

  const [matchItems, setMatchItems] = useState<MatchItem[]>([]);
  const [matchTotal, setMatchTotal] = useState(0);
  const [matchTotalPages, setMatchTotalPages] = useState(1);
  const [loadingMatches, setLoadingMatches] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [actionsMap, setActionsMap] = useState<Record<string, UserListingAction>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [urlBanner, setUrlBanner] = useState<{
    tone: "amber" | "emerald";
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didSkipInitialFetchRef = useRef(false);

  const [reportTarget, setReportTarget] = useState<PublicListing | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>("scam_fee");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const hiddenIdsKey = useMemo(() => {
    const ids = Object.values(actionsMap)
      .filter((a) => a.is_hidden)
      .map((a) => a.listing_id)
      .sort();
    return ids.join(",");
  }, [actionsMap]);

  // Hydrate filters + banners from URL once on mount (keeps `/` statically prerendered).
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    Promise.resolve().then(() => {
      if (sp.get("authError") === "1") {
        setUrlBanner({
          tone: "amber",
          text: "Google sign-in did not complete. Please try again.",
        });
      } else if (sp.get("deleted") === "1") {
        setUrlBanner({
          tone: "emerald",
          text: "Your account and saved data have been permanently deleted.",
        });
      }

      const qVal = sp.get("q") ?? "";
      const exVal = sp.get("exclude") ?? "";
      const typesVal = readCleanMultiParam(sp, "type");
      const domainsVal = readCleanMultiParam(sp, "domain");
      const branchesVal = readCleanMultiParam(sp, "branch");
      const expsVal = readCleanMultiParam(sp, "exp");
      const modesVal = readCleanMultiParam(sp, "mode");
      const statesVal = readCleanMultiParam(sp, "state");
      const batchesVal = readCleanMultiParam(sp, "batch");
      const freshVal = sp.get("fresh") ?? "all";
      const unlistedVal = sp.get("unlisted") === "1";
      const paidVal = sp.get("paid") === "1";
      const govVal = sp.get("gov") === "1";
      const sortVal = (sp.get("sort") ?? "newest") as BrowseSort;
      const pageVal = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);

      if (qVal) {
        setQuery(qVal);
        setDebouncedQuery(qVal);
      }
      if (exVal) {
        setExclude(exVal);
        setDebouncedExclude(exVal);
      }
      if (typesVal.length) setSelectedTypes(typesVal);
      if (domainsVal.length) setSelectedDomains(domainsVal);
      if (branchesVal.length) setSelectedBranches(branchesVal);
      if (expsVal.length) setSelectedExperiences(expsVal);
      if (modesVal.length) setSelectedWorkModes(modesVal);
      if (statesVal.length) setSelectedStates(statesVal);
      if (batchesVal.length) setSelectedPassoutYears(batchesVal);
      if (freshVal !== "all") setFreshnessDays(freshVal);
      if (unlistedVal) setIncludeUnlistedBatch(true);
      if (paidVal) setPaidOnly(true);
      if (govVal) setGovOnly(true);
      if (SORT_OPTIONS.some((o) => o.value === sortVal)) setSort(sortVal);
      if (pageVal > 1) setPage(pageVal);

      setUrlHydrated(true);
    });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 220);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedExclude(exclude), 220);
    return () => clearTimeout(t);
  }, [exclude]);

  // Keep shareable URL in sync using repeated params (supports commas in domain names!).
  useEffect(() => {
    if (!urlHydrated || tab !== "all") return;
    const sp = new URLSearchParams();
    if (debouncedQuery.trim()) sp.set("q", debouncedQuery.trim());
    if (debouncedExclude.trim()) sp.set("exclude", debouncedExclude.trim());
    appendMultiParam(sp, "type", selectedTypes);
    appendMultiParam(sp, "domain", selectedDomains);
    appendMultiParam(sp, "branch", selectedBranches);
    appendMultiParam(sp, "exp", selectedExperiences);
    appendMultiParam(sp, "mode", selectedWorkModes);
    appendMultiParam(sp, "state", selectedStates);
    if (freshnessDays !== "all") sp.set("fresh", freshnessDays);
    if (selectedPassoutYears.length > 0) {
      appendMultiParam(sp, "batch", selectedPassoutYears);
      if (includeUnlistedBatch) sp.set("unlisted", "1");
    }
    if (paidOnly) sp.set("paid", "1");
    if (govOnly) sp.set("gov", "1");
    if (sort !== "newest") sp.set("sort", sort);
    if (page > 1) sp.set("page", String(page));

    const qs = sp.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [
    urlHydrated,
    tab,
    debouncedQuery,
    debouncedExclude,
    selectedTypes,
    selectedDomains,
    selectedBranches,
    selectedExperiences,
    selectedWorkModes,
    selectedStates,
    freshnessDays,
    selectedPassoutYears,
    includeUnlistedBatch,
    paidOnly,
    govOnly,
    sort,
    page,
  ]);

  // Fetch server-filtered 20-card page from `/api/listings`.
  useEffect(() => {
    if (!urlHydrated || tab !== "all") return;

    const isDefaultQuery =
      !debouncedQuery.trim() &&
      !debouncedExclude.trim() &&
      selectedTypes.length === 0 &&
      selectedDomains.length === 0 &&
      selectedBranches.length === 0 &&
      selectedExperiences.length === 0 &&
      selectedWorkModes.length === 0 &&
      selectedStates.length === 0 &&
      selectedPassoutYears.length === 0 &&
      freshnessDays === "all" &&
      !includeUnlistedBatch &&
      !paidOnly &&
      !govOnly &&
      sort === "newest" &&
      page === 1 &&
      !hiddenIdsKey;

    if (isDefaultQuery && !didSkipInitialFetchRef.current) {
      didSkipInitialFetchRef.current = true;
      return;
    }
    didSkipInitialFetchRef.current = true;

    const sp = new URLSearchParams();
    if (debouncedQuery.trim()) sp.set("q", debouncedQuery.trim());
    if (debouncedExclude.trim()) sp.set("exclude", debouncedExclude.trim());
    appendMultiParam(sp, "type", selectedTypes);
    appendMultiParam(sp, "domain", selectedDomains);
    appendMultiParam(sp, "branch", selectedBranches);
    appendMultiParam(sp, "exp", selectedExperiences);
    appendMultiParam(sp, "mode", selectedWorkModes);
    appendMultiParam(sp, "state", selectedStates);
    if (freshnessDays !== "all") sp.set("fresh", freshnessDays);
    if (selectedPassoutYears.length > 0) {
      appendMultiParam(sp, "batch", selectedPassoutYears);
      if (includeUnlistedBatch) sp.set("unlisted", "1");
    }
    if (paidOnly) sp.set("paid", "1");
    if (govOnly) sp.set("gov", "1");
    if (sort !== "newest") sp.set("sort", sort);
    if (page > 1) sp.set("page", String(page));
    if (hiddenIdsKey) sp.set("hidden", hiddenIdsKey);

    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setLoadingPage(true);
        setFetchError(null);
      }
    });

    fetch(`/api/listings?${sp.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load opportunities.");
        return (await res.json()) as BrowsePageResult;
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setBrowseResult(data);
          setLoadingPage(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setFetchError(
          err instanceof Error ? err.message : "Could not load opportunities."
        );
        setLoadingPage(false);
      });

    return () => controller.abort();
  }, [
    urlHydrated,
    tab,
    debouncedQuery,
    debouncedExclude,
    selectedTypes,
    selectedDomains,
    selectedBranches,
    selectedExperiences,
    selectedWorkModes,
    selectedStates,
    freshnessDays,
    selectedPassoutYears,
    includeUnlistedBatch,
    paidOnly,
    govOnly,
    sort,
    page,
    hiddenIdsKey,
  ]);

  // Fetch ranked My Matches page server-side when the tab is active.
  useEffect(() => {
    if (tab !== "matches" || !prefs) return;
    const controller = new AbortController();
    const hiddenIds = hiddenIdsKey ? hiddenIdsKey.split(",") : [];

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setLoadingMatches(true);
    });

    fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ prefs, hiddenIds, page, pageSize: 20 }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not load matches.");
        return (await res.json()) as {
          items: MatchItem[];
          total: number;
          totalPages: number;
        };
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setMatchItems(data.items);
          setMatchTotal(data.total);
          setMatchTotalPages(data.totalPages);
          setLoadingMatches(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadingMatches(false);
      });

    return () => controller.abort();
  }, [tab, prefs, hiddenIdsKey, page]);

  useEffect(() => {
    if (!reportTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setReportTarget(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reportTarget]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let mounted = true;
    let lastLoadedUid: string | null = null;

    async function loadUserState(uid: string) {
      if (lastLoadedUid === uid) return;
      lastLoadedUid = uid;
      let prefRes = await supabase!
        .from("user_preferences")
        .select(
          "include_keywords, exclude_keywords, preferred_fields, preferred_branches, preferred_types, preferred_work_modes, preferred_states, preferred_experience, preferred_passout_years, paid_only, include_not_disclosed_pay, gov_psu_preference"
        )
        .eq("user_id", uid)
        .maybeSingle();

      if (prefRes.error?.code === "42703") {
        prefRes = await supabase!
          .from("user_preferences")
          .select(
            "include_keywords, exclude_keywords, preferred_fields, preferred_types, preferred_work_modes, preferred_states, preferred_experience, preferred_passout_years, paid_only, include_not_disclosed_pay, gov_psu_preference"
          )
          .eq("user_id", uid)
          .maybeSingle();
      }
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
        .select(
          "listing_id, is_bookmarked, is_hidden, tracker_status, applied_at, note"
        )
        .eq("user_id", uid);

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
        lastLoadedUid = null;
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
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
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
      is_bookmarked:
        status !== "none" ? true : actionsMap[listingId]?.is_bookmarked ?? false,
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

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      flash("Filtered link copied — share it anywhere!");
    } catch {
      flash("Copy failed — copy the URL from your browser address bar.");
    }
  }

  function resetFilters() {
    setQuery("");
    setDebouncedQuery("");
    setExclude("");
    setDebouncedExclude("");
    setSelectedTypes([]);
    setSelectedDomains([]);
    setSelectedBranches([]);
    setSelectedExperiences([]);
    setSelectedWorkModes([]);
    setSelectedStates([]);
    setSelectedPassoutYears([]);
    setFreshnessDays("all");
    setIncludeUnlistedBatch(false);
    setPaidOnly(false);
    setGovOnly(false);
    setSort("newest");
    setPage(1);
  }

  const { facets } = browseResult;

  const domainOptions = useMemo<MultiSelectOption[]>(
    () =>
      facets.domains.map((d) => ({
        value: d.value,
        label: d.value,
        count: d.count,
      })),
    [facets.domains]
  );

  const branchOptions = useMemo<MultiSelectOption[]>(
    () =>
      facets.branches.map((b) => ({
        value: b.value,
        label: b.value,
        count: b.count,
      })),
    [facets.branches]
  );

  const stateOptions = useMemo<MultiSelectOption[]>(
    () => [
      { value: "__remote__", label: "Remote only" },
      ...facets.states.map((st) => ({ value: st, label: st })),
    ],
    [facets.states]
  );

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; remove: () => void }> = [];
    const labelOf = (opts: MultiSelectOption[], val: string) =>
      opts.find((o) => o.value === val)?.label ?? val;

    for (const v of selectedDomains) {
      chips.push({
        key: `dom:${v}`,
        label: v,
        remove: () => {
          setSelectedDomains((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedBranches) {
      chips.push({
        key: `br:${v}`,
        label: `Branch: ${v}`,
        remove: () => {
          setSelectedBranches((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedExperiences) {
      chips.push({
        key: `exp:${v}`,
        label: labelOf(EXPERIENCE_OPTIONS, v),
        remove: () => {
          setSelectedExperiences((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedTypes) {
      chips.push({
        key: `type:${v}`,
        label: labelOf(EMPLOYMENT_OPTIONS, v),
        remove: () => {
          setSelectedTypes((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedWorkModes) {
      chips.push({
        key: `mode:${v}`,
        label: labelOf(WORK_MODE_OPTIONS, v),
        remove: () => {
          setSelectedWorkModes((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedStates) {
      chips.push({
        key: `st:${v}`,
        label: labelOf(stateOptions, v),
        remove: () => {
          setSelectedStates((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    for (const v of selectedPassoutYears) {
      chips.push({
        key: `yr:${v}`,
        label: `Batch ${v}`,
        remove: () => {
          setSelectedPassoutYears((cur) => cur.filter((x) => x !== v));
          setPage(1);
        },
      });
    }
    return chips;
  }, [
    selectedDomains,
    selectedBranches,
    selectedExperiences,
    selectedTypes,
    selectedWorkModes,
    selectedStates,
    selectedPassoutYears,
    stateOptions,
  ]);

  const hasActiveFilters =
    Boolean(query) ||
    Boolean(exclude) ||
    activeChips.length > 0 ||
    freshnessDays !== "all" ||
    paidOnly ||
    govOnly ||
    sort !== "newest";

  const displayItems: Array<{ listing: PublicListing; score: number | null }> =
    tab === "matches"
      ? matchItems
      : browseResult.items.map((listing) => ({ listing, score: null }));
  const totalCount = tab === "matches" ? matchTotal : browseResult.total;
  const totalPages = tab === "matches" ? matchTotalPages : browseResult.totalPages;
  const safePage = Math.min(page, Math.max(1, totalPages));
  const isBusy = tab === "matches" ? loadingMatches : loadingPage;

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

      {urlBanner && (
        <div
          role="status"
          className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            urlBanner.tone === "emerald"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <span>{urlBanner.text}</span>
          <button
            type="button"
            onClick={() => setUrlBanner(null)}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {fetchError && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {fetchError}
        </div>
      )}

      {/* Browse vs My Matches tab bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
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
            All Opportunities ({facets.totalAll})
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
        <p className="text-xs text-slate-500">
          {facets.companyCount} employers hiring across India
        </p>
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
                placeholder="e.g. embedded, VLSI, intern, Bengaluru, Python…"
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

            <MultiSelectDropdown
              label="Field / Domain"
              placeholder="All fields"
              options={domainOptions}
              selected={selectedDomains}
              onChange={(next) => {
                setSelectedDomains(next);
                setPage(1);
              }}
            />

            <MultiSelectDropdown
              label="Engineering Branch"
              placeholder="All branches"
              options={branchOptions}
              selected={selectedBranches}
              onChange={(next) => {
                setSelectedBranches(next);
                setPage(1);
              }}
            />

            <MultiSelectDropdown
              label="Experience level"
              placeholder="All experience"
              options={EXPERIENCE_OPTIONS}
              selected={selectedExperiences}
              onChange={(next) => {
                setSelectedExperiences(next);
                setPage(1);
              }}
            />

            <MultiSelectDropdown
              label="Opportunity type"
              placeholder="All types"
              options={EMPLOYMENT_OPTIONS}
              selected={selectedTypes}
              onChange={(next) => {
                setSelectedTypes(next);
                setPage(1);
              }}
            />

            <MultiSelectDropdown
              label="Work mode"
              placeholder="All work modes"
              options={WORK_MODE_OPTIONS}
              selected={selectedWorkModes}
              onChange={(next) => {
                setSelectedWorkModes(next);
                setPage(1);
              }}
            />

            <MultiSelectDropdown
              label="State / Location"
              placeholder="All India"
              options={stateOptions}
              selected={selectedStates}
              onChange={(next) => {
                setSelectedStates(next);
                setPage(1);
              }}
            />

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

            <div>
              <label
                htmlFor="sort-select"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Sort by
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as BrowseSort);
                  setPage(1);
                }}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.remove}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200 transition hover:bg-indigo-100"
                >
                  {chip.label}
                  <span aria-hidden="true" className="text-indigo-500">
                    ×
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <span>Batch</span>
                <div className="w-36">
                  <MultiSelectDropdown
                    compact
                    label="Passout years"
                    placeholder="All years"
                    options={PASSOUT_YEAR_OPTIONS}
                    selected={selectedPassoutYears}
                    onChange={(next) => {
                      setSelectedPassoutYears(next);
                      setPage(1);
                    }}
                  />
                </div>
              </div>

              {selectedPassoutYears.length > 0 && (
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
                  Include roles without stated batch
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
                Paid only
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

            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span aria-live="polite" className="text-slate-600">
                {isBusy ? (
                  <span className="font-medium text-indigo-700">
                    Updating results…
                  </span>
                ) : fetchError ? (
                  <span className="text-rose-700">Could not update count</span>
                ) : (
                  <>
                    Showing{" "}
                    <strong className="font-semibold text-slate-900">
                      {totalCount}
                    </strong>{" "}
                    of {facets.totalAll}
                  </>
                )}
              </span>
              {hasActiveFilters && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
          {prefs ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing <strong>{totalCount}</strong> ranked matches based on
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
      <div
        className={`mt-6 space-y-4 transition-opacity ${
          isBusy ? "opacity-60" : "opacity-100"
        }`}
      >
        {isBusy && displayItems.length === 0 ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
        ) : displayItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-base font-medium text-slate-900">
              {tab === "matches"
                ? "No matches yet."
                : "No matching opportunities found."}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {tab === "matches"
                ? "Try broadening your saved keywords, branches, or states in Preferences."
                : "Try clearing a filter or loosening your search words."}
            </p>
          </div>
        ) : (
          displayItems.map(({ listing, score }) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              matchScore={score}
              action={actionsMap[listing.id]}
              onToggleBookmark={handleToggleBookmark}
              onToggleHide={handleToggleHide}
              onStatusChange={handleStatusChange}
              onReport={(l) => {
                setReportReason("scam_fee");
                setReportDetails("");
                setReportTarget(l);
              }}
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
            disabled={safePage <= 1 || isBusy}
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
            disabled={safePage >= totalPages || isBusy}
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportTarget(null);
          }}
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
