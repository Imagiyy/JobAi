"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { isSafeHttpUrl } from "@/lib/supabasePublic";
import type { PublicListing } from "@/types/listing";
import type { TrackerStatus, UserListingAction } from "@/types/user";

interface TrackerRow extends UserListingAction {
  listing: (PublicListing & { status?: string }) | null;
}

const STATUS_OPTIONS: Array<{ value: TrackerStatus; label: string }> = [
  { value: "saved", label: "Saved" },
  { value: "applied", label: "Applied" },
  { value: "interviewing", label: "Interviewing" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

export default function TrackerPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [rows, setRows] = useState<TrackerRow[]>([]);
  const [filterStatus, setFilterStatus] = useState<"all" | TrackerStatus>("all");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const supabase = getSupabaseBrowser();
      if (!supabase) {
        await Promise.resolve();
        setLoading(false);
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id ?? null;
      setUserId(uid);
      if (!uid) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("user_listing_actions")
        .select(
          "listing_id, is_bookmarked, is_hidden, tracker_status, applied_at, note, listings (id, source_id, title, company_name, summary_plain, apply_url, attribution_name, attribution_url, employment_type, work_mode, field, industry, experience_level, education_level, passout_years, city, state, country_code, currency, pay_min, pay_max, pay_period, is_unpaid, is_gov_psu, gov_meta, deadline, posted_at, status)"
        )
        .eq("user_id", uid)
        .or("is_bookmarked.eq.true,tracker_status.neq.none")
        .order("updated_at", { ascending: false });

      const mapped = ((data ?? []) as unknown as Array<
        UserListingAction & { listings: (PublicListing & { status?: string }) | null }
      >).map((r) => ({
        listing_id: r.listing_id,
        is_bookmarked: r.is_bookmarked,
        is_hidden: r.is_hidden,
        tracker_status: r.tracker_status,
        applied_at: r.applied_at,
        note: r.note ?? "",
        listing: r.listings,
      }));
      setRows(mapped);
      setLoading(false);
    }

    load();
  }, []);

  async function saveRow(listingId: string, patch: Partial<UserListingAction>) {
    const supabase = getSupabaseBrowser();
    if (!supabase || !userId) return;

    const current = rows.find((r) => r.listing_id === listingId);
    if (!current) return;
    const updated = { ...current, ...patch };
    setRows((prev) =>
      prev.map((r) => (r.listing_id === listingId ? updated : r))
    );

    const { error } = await supabase.from("user_listing_actions").upsert(
      {
        user_id: userId,
        listing_id: listingId,
        is_bookmarked: updated.is_bookmarked,
        is_hidden: updated.is_hidden,
        tracker_status: updated.tracker_status,
        applied_at: updated.applied_at || null,
        note: updated.note.slice(0, 1000),
      },
      { onConflict: "user_id,listing_id" }
    );
    setMessage(error ? "Failed to save change." : "Saved.");
    setTimeout(() => setMessage(null), 2000);
  }

  async function removeRow(listingId: string) {
    await saveRow(listingId, { is_bookmarked: false, tracker_status: "none" });
    setRows((prev) => prev.filter((r) => r.listing_id !== listingId));
  }

  const visible =
    filterStatus === "all"
      ? rows
      : rows.filter((r) => r.tracker_status === filterStatus);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              My Application Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track saved roles, applied dates, and short notes. Expired roles
              stay here with an Expired badge so you never lose your notes.
            </p>
          </div>
          {message && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
              {message}
            </span>
          )}
        </div>

        {loading ? (
          <div className="mt-8 h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : !userId ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-slate-900">
              Sign in with Google to use My Tracker.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Use the “Continue with Google” button in the top bar.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  filterStatus === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                All ({rows.length})
              </button>
              {STATUS_OPTIONS.map((opt) => {
                const count = rows.filter(
                  (r) => r.tracker_status === opt.value
                ).length;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilterStatus(opt.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      filterStatus === opt.value
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200"
                    }`}
                  >
                    {opt.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-4">
              {visible.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <p className="text-sm text-slate-600">
                    Nothing here yet.{" "}
                    <Link href="/" className="font-medium text-indigo-700 underline">
                      Browse opportunities
                    </Link>{" "}
                    and click Save or pick a status.
                  </p>
                </div>
              ) : (
                visible.map((row) => {
                  const l = row.listing;
                  const safeUrl =
                    l && isSafeHttpUrl(l.apply_url) ? l.apply_url : null;
                  const isExpired = l?.status === "expired";

                  return (
                    <article
                      key={row.listing_id}
                      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            {isExpired && (
                              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                                Expired
                              </span>
                            )}
                            {l?.is_gov_psu && (
                              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                                Gov / PSU
                              </span>
                            )}
                          </div>
                          <h2 className="mt-1 text-base font-semibold text-slate-900">
                            {l?.title ?? "Listing removed"}
                          </h2>
                          <p className="text-sm text-slate-600">
                            {l?.company_name ?? ""}
                            {l?.city ? ` • ${l.city}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Original link ↗
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => removeRow(row.listing_id)}
                            className="rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                        <label className="text-xs font-medium text-slate-600">
                          Status
                          <select
                            value={row.tracker_status}
                            onChange={(e) =>
                              saveRow(row.listing_id, {
                                tracker_status: e.target.value as TrackerStatus,
                              })
                            }
                            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                          >
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="text-xs font-medium text-slate-600">
                          Applied Date
                          <input
                            type="date"
                            value={row.applied_at ?? ""}
                            onChange={(e) =>
                              saveRow(row.listing_id, {
                                applied_at: e.target.value || null,
                              })
                            }
                            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                          />
                        </label>

                        <label className="text-xs font-medium text-slate-600 sm:col-span-3">
                          Short note (e.g., referral name, interview date)
                          <textarea
                            rows={2}
                            maxLength={1000}
                            value={row.note}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.listing_id === row.listing_id
                                    ? { ...r, note: e.target.value }
                                    : r
                                )
                              )
                            }
                            onBlur={(e) =>
                              saveRow(row.listing_id, { note: e.target.value })
                            }
                            placeholder="Write a note (auto-saves on blur or click Save note)"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                          />
                          <div className="mt-1.5 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                saveRow(row.listing_id, { note: row.note })
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Save note
                            </button>
                          </div>
                        </label>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
