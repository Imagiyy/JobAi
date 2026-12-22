"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { ENGINEERING_BRANCHES } from "@/lib/fields";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { EMPTY_PREFERENCES, type UserPreferences } from "@/types/user";

const TYPE_CHOICES = [
  { value: "internship", label: "Internship" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "freelance", label: "Freelance" },
  { value: "contract", label: "Contract" },
  { value: "apprenticeship", label: "Apprenticeship" },
  { value: "graduate_trainee", label: "Graduate Trainee" },
  { value: "gov_psu", label: "Gov / PSU" },
];

const WORK_MODE_CHOICES = [
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];

const EXP_CHOICES = [
  { value: "student", label: "Student / Intern" },
  { value: "fresher", label: "Fresher (0–1 yr)" },
  { value: "junior", label: "Junior (1–3 yrs)" },
  { value: "mid", label: "Mid (3–5 yrs)" },
  { value: "senior", label: "Senior (5+ yrs)" },
];

function toggleItem(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function splitCsv(text: string): string[] {
  return text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences>(EMPTY_PREFERENCES);
  const [includeText, setIncludeText] = useState("");
  const [excludeText, setExcludeText] = useState("");
  const [statesText, setStatesText] = useState("");
  const [fieldsText, setFieldsText] = useState("");
  const [batchYearsText, setBatchYearsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDeleteText, setConfirmDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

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

      let res = await supabase
        .from("user_preferences")
        .select(
          "include_keywords, exclude_keywords, preferred_fields, preferred_branches, preferred_types, preferred_work_modes, preferred_states, preferred_experience, preferred_passout_years, paid_only, include_not_disclosed_pay, gov_psu_preference"
        )
        .eq("user_id", uid)
        .maybeSingle();

      // Zero-downtime fallback before migration 006 is applied.
      if (res.error?.code === "42703") {
        res = await supabase
          .from("user_preferences")
          .select(
            "include_keywords, exclude_keywords, preferred_fields, preferred_types, preferred_work_modes, preferred_states, preferred_experience, preferred_passout_years, paid_only, include_not_disclosed_pay, gov_psu_preference"
          )
          .eq("user_id", uid)
          .maybeSingle();
      }
      const data = res.data;

      if (data) {
        const p = data as unknown as UserPreferences;
        setPrefs({
          ...EMPTY_PREFERENCES,
          ...p,
          preferred_branches: p.preferred_branches ?? [],
          preferred_passout_years: p.preferred_passout_years ?? [],
        });
        setIncludeText(p.include_keywords.join(", "));
        setExcludeText(p.exclude_keywords.join(", "));
        setStatesText(p.preferred_states.join(", "));
        setFieldsText(p.preferred_fields.join(", "));
        setBatchYearsText((p.preferred_passout_years ?? []).join(", "));
      }
      setLoading(false);
    }

    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase || !userId) return;

    setSaving(true);
    setStatusMsg(null);
    const payload: UserPreferences = {
      ...prefs,
      include_keywords: splitCsv(includeText),
      exclude_keywords: splitCsv(excludeText),
      preferred_states: splitCsv(statesText),
      preferred_fields: splitCsv(fieldsText),
      preferred_passout_years: splitCsv(batchYearsText)
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 2018 && n <= 2031),
    };
    let { error } = await supabase.from("user_preferences").upsert(
      { user_id: userId, ...payload },
      { onConflict: "user_id" }
    );
    if (error && (error.code === "PGRST204" || error.code === "42703") && /preferred_branches/i.test(error.message)) {
      const legacyPayload = { ...payload };
      delete legacyPayload.preferred_branches;
      const retry = await supabase.from("user_preferences").upsert(
        { user_id: userId, ...legacyPayload },
        { onConflict: "user_id" }
      );
      error = retry.error;
    }
    setSaving(false);
    setPrefs(payload);
    setStatusMsg(
      error
        ? "Could not save preferences — confirm you completed 18+ consent and migration 002."
        : "Preferences saved! Check the “My Matches” tab on Browse."
    );
  }

  async function handleDeleteAccount() {
    if (confirmDeleteText !== "DELETE") return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    setDeleting(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setDeleting(false);
      setStatusMsg("Could not delete account yet. Contact zuwiabrar@gmail.com.");
      return;
    }
    await supabase.auth.signOut();
    router.push("/?deleted=1");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Saved Preferences &amp; Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Your choices here power the ranked <strong>My Matches</strong> tab on
          the home page.
        </p>

        {loading ? (
          <div className="mt-8 h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : !userId ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-slate-900">
              Sign in with Google to save preferences.
            </p>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSave}
              className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div>
                <label className="block text-sm font-medium text-slate-800">
                  Include keywords / roles / skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={includeText}
                  onChange={(e) => setIncludeText(e.target.value)}
                  placeholder="e.g. intern, marketing, react, analyst"
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800">
                  Exclude keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={excludeText}
                  onChange={(e) => setExcludeText(e.target.value)}
                  placeholder="e.g. telecalling, commission, staff engineer"
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-800">
                    Preferred states (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={statesText}
                    onChange={(e) => setStatesText(e.target.value)}
                    placeholder="e.g. Karnataka, Maharashtra, Delhi"
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Remote jobs are always still considered.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-800">
                    Preferred fields (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={fieldsText}
                    onChange={(e) => setFieldsText(e.target.value)}
                    placeholder="e.g. Embedded & Firmware, Semiconductor & VLSI, Software & CS, Finance"
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800">
                  Preferred passout / batch year(s) (comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={batchYearsText}
                  onChange={(e) => setBatchYearsText(e.target.value)}
                  placeholder="e.g. 2026, 2027"
                  className="mt-1.5 min-h-[42px] w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Listings that don’t specify a batch year are still kept in My Matches.
                </p>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-800">
                  Preferred engineering branches (optional)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ENGINEERING_BRANCHES.map((branch) => {
                    const selected = prefs.preferred_branches ?? [];
                    const active = selected.includes(branch);
                    return (
                      <button
                        key={branch}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            preferred_branches: toggleItem(
                              p.preferred_branches ?? [],
                              branch
                            ),
                          }))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                          active
                            ? "bg-cyan-700 text-white ring-cyan-700"
                            : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {branch}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Roles without a detected branch tag remain included in My Matches.
                </p>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-800">
                  Opportunity types (leave empty for all)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TYPE_CHOICES.map((c) => {
                    const active = prefs.preferred_types.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            preferred_types: toggleItem(p.preferred_types, c.value),
                          }))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                          active
                            ? "bg-indigo-600 text-white ring-indigo-600"
                            : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-800">Work mode</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WORK_MODE_CHOICES.map((c) => {
                    const active = prefs.preferred_work_modes.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            preferred_work_modes: toggleItem(
                              p.preferred_work_modes,
                              c.value
                            ),
                          }))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                          active
                            ? "bg-emerald-600 text-white ring-emerald-600"
                            : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-800">
                  Experience level
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {EXP_CHOICES.map((c) => {
                    const active = prefs.preferred_experience.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({
                            ...p,
                            preferred_experience: toggleItem(
                              p.preferred_experience,
                              c.value
                            ),
                          }))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                          active
                            ? "bg-slate-900 text-white ring-slate-900"
                            : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={prefs.paid_only}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, paid_only: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Paid only (hide unpaid internships)
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={prefs.include_not_disclosed_pay}
                    onChange={(e) =>
                      setPrefs((p) => ({
                        ...p,
                        include_not_disclosed_pay: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Include roles where pay isn’t listed
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800">
                  Gov / PSU opportunities
                  <select
                    value={prefs.gov_psu_preference}
                    onChange={(e) =>
                      setPrefs((p) => ({
                        ...p,
                        gov_psu_preference: e.target.value as
                          | "include"
                          | "only"
                          | "exclude",
                      }))
                    }
                    className="mt-1.5 block min-h-[40px] w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="include">Include alongside private roles</option>
                    <option value="only">Show Gov / PSU only</option>
                    <option value="exclude">Hide Gov / PSU</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  {saving ? "Saving…" : "Save preferences"}
                </button>
                {statusMsg && (
                  <p className="text-sm text-slate-700">{statusMsg}</p>
                )}
              </div>
            </form>

            {/* DPDP self-service deletion */}
            <section className="mt-8 rounded-xl border border-rose-200 bg-rose-50/60 p-6">
              <h2 className="text-base font-semibold text-rose-900">
                Delete my account &amp; data (DPDP right to erasure)
              </h2>
              <p className="mt-1 text-sm text-rose-800">
                Permanently deletes your account, saved preferences, bookmarks,
                application tracker notes, and reports. This cannot be undone.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={confirmDeleteText}
                  onChange={(e) => setConfirmDeleteText(e.target.value)}
                  placeholder="Type DELETE to confirm"
                  className="min-h-[40px] rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={confirmDeleteText !== "DELETE" || deleting}
                  onClick={handleDeleteAccount}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {deleting ? "Deleting…" : "Delete my account"}
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
