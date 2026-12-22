"use client";

import { useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { isSafeHttpUrl } from "@/lib/supabasePublic";

interface SyncRunRow {
  id: string;
  source_id: string;
  started_at: string;
  status: string;
  fetched_count: number;
  inserted_count: number;
  updated_count: number;
  expired_count: number;
  error_message: string | null;
}

interface ReportRow {
  id: string;
  listing_id: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
  listings: {
    id: string;
    title: string;
    company_name: string;
    scam_flag: boolean;
    status: string;
  } | null;
}

interface SourceRow {
  id: string;
  name: string;
  is_enabled: boolean;
  last_synced_at: string | null;
}

interface SubmissionTicket {
  id: string;
  title: string;
  company_name: string;
  apply_url: string;
  summary_plain: string;
  employment_type: string;
  work_mode: string;
  field: string | null;
  industry: string | null;
  experience_level: string;
  city: string | null;
  state: string | null;
  country_code: string;
  currency: string;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: string | null;
  is_unpaid: boolean;
  is_gov_psu: boolean;
  passout_years?: number[];
  gov_meta: Record<string, unknown> | null;
  deadline: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string;
  created_at: string;
}

interface ManagedListingRow {
  id: string;
  source_id: string;
  listing_origin: string;
  title: string;
  company_name: string;
  apply_url: string;
  summary_plain: string;
  employment_type: string;
  work_mode: string;
  experience_level: string;
  field: string | null;
  industry: string | null;
  city: string | null;
  state: string | null;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: string | null;
  is_unpaid: boolean;
  is_gov_psu: boolean;
  passout_years?: number[];
  gov_meta: Record<string, unknown> | null;
  deadline: string | null;
  status: string;
  scam_flag: boolean;
  updated_at: string;
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<"tickets" | "curate" | "manage" | "reports" | "health">("tickets");
  const [msg, setMsg] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SubmissionTicket[]>([]);
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [runs, setRuns] = useState<SyncRunRow[]>([]);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [managedRows, setManagedRows] = useState<ManagedListingRow[]>([]);
  const [manageQuery, setManageQuery] = useState("");
  const [manageStatus, setManageStatus] = useState<"all" | "active" | "expired" | "hidden">("active");
  const [manageOrigin, setManageOrigin] = useState<"all" | "curated" | "community_submission" | "feed">("curated");
  const [editingListing, setEditingListing] = useState<ManagedListingRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Quick curation form for Gov/PSU & local non-tech internships.
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [employmentType, setEmploymentType] = useState("gov_psu");
  const [workMode, setWorkMode] = useState("onsite");
  const [experienceLevel, setExperienceLevel] = useState("fresher");
  const [field, setField] = useState("");
  const [industry, setIndustry] = useState("");
  const [payMin, setPayMin] = useState("");
  const [payMax, setPayMax] = useState("");
  const [payPeriod, setPayPeriod] = useState("monthly");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [isGovPsu, setIsGovPsu] = useState(true);
  const [isUnpaid, setIsUnpaid] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [passoutYearsText, setPassoutYearsText] = useState("");
  const [vacancies, setVacancies] = useState("");
  const [officialFee, setOfficialFee] = useState("");
  const [ageLimit, setAgeLimit] = useState("");
  const [adNumber, setAdNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function refreshAdminData() {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const [tktRes, repRes, runRes, srcRes] = await Promise.all([
      supabase
        .from("opportunity_submissions")
        .select(
          "id, title, company_name, apply_url, summary_plain, employment_type, work_mode, field, industry, experience_level, city, state, country_code, currency, pay_min, pay_max, pay_period, is_unpaid, is_gov_psu, passout_years, gov_meta, deadline, status, admin_note, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("listing_reports")
        .select(
          "id, listing_id, reason, details, status, created_at, listings (id, title, company_name, scam_flag, status)"
        )
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("sync_runs")
        .select(
          "id, source_id, started_at, status, fetched_count, inserted_count, updated_count, expired_count, error_message"
        )
        .order("started_at", { ascending: false })
        .limit(40),
      supabase
        .from("sources")
        .select("id, name, is_enabled, last_synced_at")
        .order("id"),
    ]);

    setTickets((tktRes.data ?? []) as SubmissionTicket[]);
    setReports((repRes.data ?? []) as unknown as ReportRow[]);
    setRuns((runRes.data ?? []) as SyncRunRow[]);
    setSources((srcRes.data ?? []) as SourceRow[]);
  }

  async function loadManagedListings(
    statusFilter = manageStatus,
    originFilter = manageOrigin,
    searchText = manageQuery
  ) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let q = supabase
      .from("listings")
      .select(
        "id, source_id, listing_origin, title, company_name, apply_url, summary_plain, employment_type, work_mode, experience_level, field, industry, city, state, pay_min, pay_max, pay_period, is_unpaid, is_gov_psu, passout_years, gov_meta, deadline, status, scam_flag, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(60);
    if (statusFilter !== "all") q = q.eq("status", statusFilter);
    if (originFilter !== "all") q = q.eq("listing_origin", originFilter);
    const trimmed = searchText.trim();
    if (trimmed) {
      q = q.or(`title.ilike.%${trimmed}%,company_name.ilike.%${trimmed}%`);
    }
    const { data, error } = await q;
    if (error) {
      setMsg(`Could not load listings: ${error.message}`);
      return;
    }
    setManagedRows((data ?? []) as unknown as ManagedListingRow[]);
  }

  async function updateListingStatus(
    id: string,
    nextStatus: "active" | "expired" | "hidden"
  ) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const patch =
      nextStatus === "active"
        ? { status: "active", scam_flag: false, scam_reason: null }
        : { status: nextStatus };
    const { error } = await supabase.from("listings").update(patch).eq("id", id);
    setMsg(error ? `Status update failed: ${error.message}` : `Listing marked ${nextStatus}.`);
    await loadManagedListings();
  }

  async function deleteListingRow(id: string, rowTitle: string) {
    if (!window.confirm(`Permanently delete "${rowTitle}"? This cannot be undone.`)) {
      return;
    }
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { error } = await supabase.from("listings").delete().eq("id", id);
    setMsg(error ? `Delete failed: ${error.message}` : "Listing permanently deleted.");
    await loadManagedListings();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingListing) return;
    if (!isSafeHttpUrl(editingListing.apply_url)) {
      setMsg("Please enter a valid http:// or https:// URL.");
      return;
    }
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setSavingEdit(true);
    const { error } = await supabase
      .from("listings")
      .update({
        title: editingListing.title.trim(),
        company_name: editingListing.company_name.trim(),
        apply_url: editingListing.apply_url.trim(),
        summary_plain: editingListing.summary_plain
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 500),
        employment_type: editingListing.employment_type,
        work_mode: editingListing.work_mode,
        experience_level: editingListing.experience_level,
        field: editingListing.field?.trim() || null,
        industry: editingListing.industry?.trim() || null,
        city: editingListing.city?.trim() || null,
        state: editingListing.state?.trim() || null,
        deadline: editingListing.deadline || null,
        is_unpaid: editingListing.is_unpaid,
        is_gov_psu: editingListing.is_gov_psu,
      })
      .eq("id", editingListing.id);
    setSavingEdit(false);
    if (error) {
      setMsg(`Update failed: ${error.message}`);
      return;
    }
    setEditingListing(null);
    setMsg("Listing updated!");
    await loadManagedListings();
  }

  useEffect(() => {
    async function checkAdmin() {
      const supabase = getSupabaseBrowser();
      if (!supabase) {
        await Promise.resolve();
        setLoading(false);
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        setLoading(false);
        return;
      }

      const { data: prof } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("user_id", uid)
        .maybeSingle();

      if (prof?.role === "admin") {
        setIsAdmin(true);
        await refreshAdminData();
      }
      setLoading(false);
    }

    checkAdmin();
  }, []);

  async function handleAddCurated(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    if (!isSafeHttpUrl(applyUrl)) {
      setMsg("Please enter a valid http:// or https:// official URL.");
      return;
    }

    setSubmitting(true);
    setMsg(null);
    const dedupKey = [company, title, city || "india"]
      .map((s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim())
      .join("|");
    const externalId = `curated-${Date.now()}`;

    const govMeta = isGovPsu
      ? {
          ...(vacancies.trim() ? { vacancies: vacancies.trim() } : {}),
          ...(officialFee.trim() ? { official_fee: officialFee.trim() } : {}),
          ...(ageLimit.trim() ? { age_limit_note: ageLimit.trim() } : {}),
          ...(adNumber.trim() ? { ad_number: adNumber.trim() } : {}),
        }
      : null;

    const passoutYears = passoutYearsText
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 2018 && n <= 2031);
    const parsedMin = payMin.trim() ? Number(payMin) : null;
    const parsedMax = payMax.trim() ? Number(payMax) : null;
    if (
      parsedMin !== null &&
      parsedMax !== null &&
      Number.isFinite(parsedMin) &&
      Number.isFinite(parsedMax) &&
      parsedMax < parsedMin
    ) {
      setSubmitting(false);
      setMsg("Pay Max cannot be lower than Pay Min.");
      return;
    }

    const { error } = await supabase.from("listings").insert({
      source_id: "manual_gov",
      external_id: externalId,
      title: title.trim(),
      company_name: company.trim(),
      summary_plain: summary
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 500),
      apply_url: applyUrl.trim(),
      attribution_name: isGovPsu ? "Official Portal (Curated)" : "Curated Submission",
      attribution_url: applyUrl.trim(),
      employment_type: employmentType,
      work_mode: workMode,
      experience_level: experienceLevel,
      field: field.trim() || null,
      industry: industry.trim() || (isGovPsu ? "Government / PSU" : null),
      pay_min: Number.isFinite(parsedMin) ? parsedMin : null,
      pay_max: Number.isFinite(parsedMax) ? parsedMax : null,
      pay_period:
        parsedMin !== null || parsedMax !== null ? payPeriod : null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      country_code: "IN",
      currency: "INR",
      passout_years: passoutYears,
      is_unpaid: isUnpaid,
      is_gov_psu: isGovPsu,
      gov_meta: govMeta && Object.keys(govMeta).length > 0 ? govMeta : null,
      deadline: deadline || null,
      posted_at: new Date().toISOString(),
      dedup_key: dedupKey,
      listing_origin: "curated",
      status: "active",
    });

    setSubmitting(false);
    if (error) {
      setMsg(`Could not add listing: ${error.message}`);
      return;
    }

    setTitle("");
    setCompany("");
    setApplyUrl("");
    setSummary("");
    setField("");
    setIndustry("");
    setPayMin("");
    setPayMax("");
    setCity("");
    setStateName("");
    setDeadline("");
    setPassoutYearsText("");
    setVacancies("");
    setOfficialFee("");
    setAgeLimit("");
    setAdNumber("");
    setIsUnpaid(false);
    setMsg("Published curated listing! It will appear on Browse within ~1 min.");
  }

  async function resolveReport(
    reportId: string,
    listingId: string,
    action: "hide" | "restore" | "dismiss"
  ) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    if (action === "hide") {
      const lRes = await supabase
        .from("listings")
        .update({ status: "hidden", scam_flag: true })
        .eq("id", listingId);
      const rRes = await supabase
        .from("listing_reports")
        .update({ status: "resolved" })
        .eq("id", reportId);
      setMsg(
        lRes.error || rRes.error
          ? `Action failed: ${lRes.error?.message ?? rRes.error?.message}`
          : "Listing hidden and report resolved."
      );
    } else if (action === "restore") {
      const lRes = await supabase
        .from("listings")
        .update({ status: "active", scam_flag: false, scam_reason: null })
        .eq("id", listingId);
      const rRes = await supabase
        .from("listing_reports")
        .update({ status: "dismissed" })
        .eq("id", reportId);
      setMsg(
        lRes.error || rRes.error
          ? `Restore failed: ${lRes.error?.message ?? rRes.error?.message}`
          : "Listing restored and report dismissed."
      );
    } else {
      const rRes = await supabase
        .from("listing_reports")
        .update({ status: "dismissed" })
        .eq("id", reportId);
      setMsg(
        rRes.error ? `Dismiss failed: ${rRes.error.message}` : "Report dismissed."
      );
    }
    await refreshAdminData();
  }

  async function reviewTicket(
    ticket: SubmissionTicket,
    decision: "approve" | "reject"
  ) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setMsg(null);
    const note = (ticketNotes[ticket.id] ?? "").trim().slice(0, 400);

    if (decision === "reject") {
      const { error } = await supabase
        .from("opportunity_submissions")
        .update({
          status: "rejected",
          admin_note: note,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", ticket.id);
      setMsg(error ? `Reject failed: ${error.message}` : "Ticket rejected.");
      await refreshAdminData();
      return;
    }

    if (!isSafeHttpUrl(ticket.apply_url)) {
      setMsg("Blocked: ticket URL is not http(s).");
      return;
    }

    const dedupKey = [ticket.company_name, ticket.title, ticket.city || "india"]
      .map((s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim())
      .join("|");

    const { data: inserted, error: insErr } = await supabase
      .from("listings")
      .insert({
        source_id: "manual_gov",
        external_id: `community-${ticket.id}`,
        title: ticket.title,
        company_name: ticket.company_name,
        summary_plain: ticket.summary_plain.slice(0, 500),
        apply_url: ticket.apply_url,
        attribution_name: ticket.is_gov_psu
          ? "Official Portal (Verified)"
          : "Community Submission (Verified)",
        attribution_url: ticket.apply_url,
        employment_type: ticket.employment_type,
        work_mode: ticket.work_mode,
        field: ticket.field,
        industry: ticket.industry,
        experience_level: ticket.experience_level,
        city: ticket.city,
        state: ticket.state,
        country_code: ticket.country_code || "IN",
        currency: ticket.currency || "INR",
        pay_min: ticket.pay_min,
        pay_max: ticket.pay_max,
        pay_period: ticket.pay_period,
        is_unpaid: ticket.is_unpaid,
        is_gov_psu: ticket.is_gov_psu,
        passout_years: ticket.passout_years ?? [],
        gov_meta: ticket.gov_meta,
        deadline: ticket.deadline,
        posted_at: new Date().toISOString(),
        dedup_key: dedupKey,
        listing_origin: "community_submission",
        status: "active",
      })
      .select("id")
      .single();

    if (insErr) {
      setMsg(`Publish failed: ${insErr.message}`);
      return;
    }

    const { error: tktUpdErr } = await supabase
      .from("opportunity_submissions")
      .update({
        status: "approved",
        admin_note: note,
        published_listing_id: inserted?.id ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", ticket.id);

    setMsg(
      tktUpdErr
        ? `Published listing, but failed updating ticket status: ${tktUpdErr.message}`
        : "Ticket approved and published live!"
    );
    await refreshAdminData();
  }

  async function toggleSource(sourceId: string, enabled: boolean) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { error } = await supabase
      .from("sources")
      .update({ is_enabled: enabled })
      .eq("id", sourceId);
    setMsg(
      error
        ? `Could not update source: ${error.message}`
        : `Source "${sourceId}" ${enabled ? "enabled" : "disabled"}.`
    );
    await refreshAdminData();
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Admin Curation &amp; Health
        </h1>

        {loading ? (
          <div className="mt-6 h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : !isAdmin ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="font-medium text-slate-900">Admin access only.</p>
            <p className="mt-1 text-sm text-slate-600">
              Sign in with an account promoted to <code>role = &apos;admin&apos;</code> in
              Supabase <code>user_profiles</code>.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTab("tickets")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "tickets"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Tickets ({tickets.filter((t) => t.status === "pending").length} pending)
              </button>
              <button
                type="button"
                onClick={() => setTab("curate")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "curate"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Add Gov/PSU / Internship
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("manage");
                  loadManagedListings();
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "manage"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Manage Listings
              </button>
              <button
                type="button"
                onClick={() => setTab("reports")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "reports"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Reports ({reports.filter((r) => r.status === "open").length} open)
              </button>
              <button
                type="button"
                onClick={() => setTab("health")}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === "health"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Source Health
              </button>
            </div>

            {msg && (
              <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900">
                {msg}
              </div>
            )}

            {tab === "tickets" && (
              <div className="mt-6 space-y-3">
                {tickets.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                    No user-submitted tickets yet. Logged-in users can submit
                    openings at <code>/submit</code>.
                  </p>
                ) : (
                  tickets.map((t) => {
                    const safeUrl = isSafeHttpUrl(t.apply_url) ? t.apply_url : null;
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                  t.status === "approved"
                                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                    : t.status === "rejected"
                                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                      : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                                }`}
                              >
                                {t.status}
                              </span>
                              <span className="text-xs text-slate-500">
                                {t.employment_type} · {t.work_mode}
                                {t.is_unpaid ? " · UNPAID" : ""}
                                {t.is_gov_psu ? " · GOV/PSU" : ""}
                              </span>
                            </div>
                            <h2 className="mt-1 text-base font-semibold text-slate-900">
                              {t.title} — {t.company_name}
                            </h2>
                            <p className="mt-1 text-sm text-slate-600">
                              {t.summary_plain}
                            </p>
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-block text-xs font-medium text-indigo-700 underline"
                              >
                                Verify original link ↗
                              </a>
                            )}
                          </div>
                        </div>

                        {t.status === "pending" && (
                          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                            <input
                              type="text"
                              placeholder="Optional note shown to submitter…"
                              value={ticketNotes[t.id] ?? ""}
                              onChange={(e) =>
                                setTicketNotes((prev) => ({
                                  ...prev,
                                  [t.id]: e.target.value,
                                }))
                              }
                              className="min-h-[36px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => reviewTicket(t, "approve")}
                              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              Approve &amp; Publish
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewTicket(t, "reject")}
                              className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "curate" && (
              <form
                onSubmit={handleAddCurated}
                className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">
                    Role / Notice Title *
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Organization / Department *
                    <input
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Official Application / Notice URL (https://...) *
                  <input
                    required
                    type="url"
                    value={applyUrl}
                    onChange={(e) => setApplyUrl(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Short plain-text summary (max 500 chars) *
                  <textarea
                    required
                    rows={3}
                    maxLength={500}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-4">
                  <label className="text-xs font-medium text-slate-700">
                    Type
                    <select
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="gov_psu">Gov / PSU</option>
                      <option value="internship">Internship</option>
                      <option value="apprenticeship">Apprenticeship</option>
                      <option value="full_time">Full-time</option>
                      <option value="part_time">Part-time</option>
                      <option value="freelance">Freelance</option>
                      <option value="contract">Contract</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Work Mode
                    <select
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="onsite">On-site</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="remote">Remote</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    City
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    State
                    <input
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs font-medium text-slate-700">
                    Experience
                    <select
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="student">Student / Intern</option>
                      <option value="fresher">Fresher (0–1 yr)</option>
                      <option value="junior">Junior (1–3 yrs)</option>
                      <option value="mid">Mid (3–5 yrs)</option>
                      <option value="senior">Senior (5+ yrs)</option>
                      <option value="any">Any</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Field / Domain
                    <input
                      value={field}
                      onChange={(e) => setField(e.target.value)}
                      placeholder="e.g. Embedded & Firmware"
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Industry
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Semiconductor / PSU"
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs font-medium text-slate-700">
                    Pay Min (₹)
                    <input
                      type="number"
                      min={0}
                      disabled={isUnpaid}
                      value={payMin}
                      onChange={(e) => setPayMin(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Pay Max (₹)
                    <input
                      type="number"
                      min={0}
                      disabled={isUnpaid}
                      value={payMax}
                      onChange={(e) => setPayMax(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Period
                    <select
                      disabled={isUnpaid}
                      value={payPeriod}
                      onChange={(e) => setPayPeriod(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm disabled:bg-slate-100"
                    >
                      <option value="monthly">/ month</option>
                      <option value="annual">/ year</option>
                      <option value="hourly">/ hour</option>
                      <option value="project">per project</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-5 pt-1">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isGovPsu}
                      onChange={(e) => setIsGovPsu(e.target.checked)}
                    />
                    Gov / PSU posting
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isUnpaid}
                      onChange={(e) => setIsUnpaid(e.target.checked)}
                    />
                    Unpaid internship
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    Deadline
                    <input
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    Batch year(s)
                    <input
                      type="text"
                      placeholder="e.g. 2026, 2027"
                      value={passoutYearsText}
                      onChange={(e) => setPassoutYearsText(e.target.value)}
                      className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                    />
                  </label>
                </div>

                {isGovPsu && (
                  <div className="grid gap-3 rounded-lg border border-sky-100 bg-sky-50/60 p-4 sm:grid-cols-2">
                    <input
                      placeholder="Vacancies (e.g. 240 posts)"
                      value={vacancies}
                      onChange={(e) => setVacancies(e.target.value)}
                      className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Official exam fee (e.g. ₹100; exemptions apply)"
                      value={officialFee}
                      onChange={(e) => setOfficialFee(e.target.value)}
                      className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Age limit note (e.g. 18–30 yrs)"
                      value={ageLimit}
                      onChange={(e) => setAgeLimit(e.target.value)}
                      className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Advertisement / Notice number"
                      value={adNumber}
                      onChange={(e) => setAdNumber(e.target.value)}
                      className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  {submitting ? "Publishing…" : "Publish curated listing"}
                </button>
              </form>
            )}

            {tab === "manage" && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <label className="flex-1 text-xs font-medium text-slate-700 min-w-[200px]">
                    Search title or company
                    <input
                      type="search"
                      value={manageQuery}
                      onChange={(e) => setManageQuery(e.target.value)}
                      placeholder="e.g. DRDO, UPSC, Bosch…"
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Status
                    <select
                      value={manageStatus}
                      onChange={(e) => {
                        const v = e.target.value as "all" | "active" | "expired" | "hidden";
                        setManageStatus(v);
                        loadManagedListings(v, manageOrigin, manageQuery);
                      }}
                      className="mt-1 block min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="active">Active</option>
                      <option value="expired">Expired</option>
                      <option value="hidden">Hidden</option>
                      <option value="all">All</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Origin
                    <select
                      value={manageOrigin}
                      onChange={(e) => {
                        const v = e.target.value as "all" | "curated" | "community_submission" | "feed";
                        setManageOrigin(v);
                        loadManagedListings(manageStatus, v, manageQuery);
                      }}
                      className="mt-1 block min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="curated">Curated (Gov/PSU)</option>
                      <option value="community_submission">Community</option>
                      <option value="feed">Feed</option>
                      <option value="all">All origins</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => loadManagedListings(manageStatus, manageOrigin, manageQuery)}
                    className="min-h-[38px] rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Search
                  </button>
                </div>

                {editingListing && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-5"
                  >
                    <h2 className="text-sm font-semibold text-indigo-950">
                      Edit listing
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        required
                        value={editingListing.title}
                        onChange={(e) =>
                          setEditingListing({ ...editingListing, title: e.target.value })
                        }
                        placeholder="Title"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        required
                        value={editingListing.company_name}
                        onChange={(e) =>
                          setEditingListing({
                            ...editingListing,
                            company_name: e.target.value,
                          })
                        }
                        placeholder="Company / Organization"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <input
                      required
                      type="url"
                      value={editingListing.apply_url}
                      onChange={(e) =>
                        setEditingListing({ ...editingListing, apply_url: e.target.value })
                      }
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={editingListing.summary_plain}
                      onChange={(e) =>
                        setEditingListing({
                          ...editingListing,
                          summary_plain: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input
                        value={editingListing.city ?? ""}
                        onChange={(e) =>
                          setEditingListing({ ...editingListing, city: e.target.value })
                        }
                        placeholder="City"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        value={editingListing.state ?? ""}
                        onChange={(e) =>
                          setEditingListing({ ...editingListing, state: e.target.value })
                        }
                        placeholder="State"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        value={editingListing.field ?? ""}
                        onChange={(e) =>
                          setEditingListing({ ...editingListing, field: e.target.value })
                        }
                        placeholder="Field"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="date"
                        value={editingListing.deadline ?? ""}
                        onChange={(e) =>
                          setEditingListing({
                            ...editingListing,
                            deadline: e.target.value || null,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        {savingEdit ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingListing(null)}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {managedRows.length === 0 ? (
                    <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                      No listings match this filter.
                    </p>
                  ) : (
                    managedRows.map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                row.status === "active"
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : row.status === "hidden"
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                    : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                              }`}
                            >
                              {row.status}
                            </span>
                            <span className="text-xs text-slate-500">
                              {row.source_id} · {row.listing_origin}
                              {row.deadline ? ` · deadline ${row.deadline}` : ""}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {row.title}
                          </p>
                          <p className="text-xs text-slate-600">
                            {row.company_name}
                            {row.city ? ` • ${row.city}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingListing(row)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          {row.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => updateListingStatus(row.id, "expired")}
                              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                            >
                              Expire
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateListingStatus(row.id, "active")}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              Restore
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteListingRow(row.id, row.title)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === "reports" && (
              <div className="mt-6 space-y-3">
                {reports.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                    No reports filed yet.
                  </p>
                ) : (
                  reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900">
                          {rep.listings?.title ?? rep.listing_id}
                        </p>
                        <p className="text-xs text-slate-600">
                          Reason: <strong>{rep.reason}</strong> · Report status:{" "}
                          {rep.status} · Listing flagged:{" "}
                          {rep.listings?.scam_flag ? "YES" : "no"}
                        </p>
                        {rep.details && (
                          <p className="mt-1 text-xs text-slate-500">
                            “{rep.details}”
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            resolveReport(rep.id, rep.listing_id, "hide")
                          }
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Hide listing
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveReport(rep.id, rep.listing_id, "restore")
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveReport(rep.id, rep.listing_id, "dismiss")
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "health" && (
              <div className="mt-6 space-y-6">
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Sources (toggle on/off for quick takedowns)
                  </h2>
                  <div className="mt-3 divide-y divide-slate-100">
                    {sources.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                      >
                        <div>
                          <span className="font-medium text-slate-900">{s.name}</span>{" "}
                          <span className="text-xs text-slate-500">({s.id})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSource(s.id, !s.is_enabled)}
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            s.is_enabled
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-slate-100 text-slate-600 ring-1 ring-slate-300"
                          }`}
                        >
                          {s.is_enabled ? "Enabled" : "Disabled"}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Recent sync runs
                  </h2>
                  <table className="mt-3 w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Fetched</th>
                        <th className="py-2 pr-3">Ins / Upd / Exp</th>
                        <th className="py-2 pr-3">Started</th>
                        <th className="py-2">Notes / Warnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {runs.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 pr-3 font-medium">{r.source_id}</td>
                          <td
                            className={`py-2 pr-3 font-medium ${
                              r.status === "error"
                                ? "text-rose-700"
                                : r.status === "ok"
                                  ? "text-emerald-700"
                                  : "text-amber-700"
                            }`}
                          >
                            {r.status}
                          </td>
                          <td className="py-2 pr-3">{r.fetched_count}</td>
                          <td className="py-2 pr-3">
                            {r.inserted_count} / {r.updated_count} / {r.expired_count}
                          </td>
                          <td className="py-2 pr-3 text-slate-500">
                            {new Date(r.started_at).toLocaleString("en-IN", {
                              timeZone: "Asia/Kolkata",
                            })}
                          </td>
                          <td className="max-w-xs truncate py-2 text-slate-500" title={r.error_message ?? ""}>
                            {r.error_message || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
