"use client";

import { useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { isSafeHttpUrl } from "@/lib/supabasePublic";

interface SubmissionRow {
  id: string;
  title: string;
  company_name: string;
  apply_url: string;
  employment_type: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string;
  created_at: string;
}

export default function SubmitOpportunityPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [myTickets, setMyTickets] = useState<SubmissionRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [employmentType, setEmploymentType] = useState("internship");
  const [workMode, setWorkMode] = useState("remote");
  const [experienceLevel, setExperienceLevel] = useState("fresher");
  const [field, setField] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [isUnpaid, setIsUnpaid] = useState(false);
  const [isGovPsu, setIsGovPsu] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [passoutYearsText, setPassoutYearsText] = useState("");
  const [payMin, setPayMin] = useState("");
  const [payMax, setPayMax] = useState("");
  const [payPeriod, setPayPeriod] = useState("monthly");
  const [officialFee, setOfficialFee] = useState("");
  const [vacancies, setVacancies] = useState("");

  async function loadMyTickets(uid: string) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { data } = await supabase
      .from("opportunity_submissions")
      .select("id, title, company_name, apply_url, employment_type, status, admin_note, created_at")
      .eq("submitted_by", uid)
      .order("created_at", { ascending: false })
      .limit(30);
    setMyTickets((data ?? []) as SubmissionRow[]);
  }

  useEffect(() => {
    async function init() {
      const supabase = getSupabaseBrowser();
      if (!supabase) {
        await Promise.resolve();
        setLoading(false);
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id ?? null;
      setUserId(uid);
      if (uid) await loadMyTickets(uid);
      setLoading(false);
    }
    init();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase || !userId) return;

    if (!isSafeHttpUrl(applyUrl)) {
      setFeedback("Please enter a valid https:// or http:// link to the official posting.");
      return;
    }

    const parsedMin = payMin.trim() ? Number(payMin) : null;
    const parsedMax = payMax.trim() ? Number(payMax) : null;
    if (
      parsedMin !== null &&
      parsedMax !== null &&
      Number.isFinite(parsedMin) &&
      Number.isFinite(parsedMax) &&
      parsedMax < parsedMin
    ) {
      setFeedback("Pay Max cannot be lower than Pay Min.");
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    const cleanSummary = summary
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 500);
    const passoutYears = passoutYearsText
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 2018 && n <= 2031);
    const govMeta = isGovPsu
      ? {
          ...(vacancies.trim() ? { vacancies: vacancies.trim() } : {}),
          ...(officialFee.trim() ? { official_fee: officialFee.trim() } : {}),
        }
      : null;

    const { error } = await supabase.from("opportunity_submissions").insert({
      submitted_by: userId,
      title: title.trim(),
      company_name: company.trim(),
      apply_url: applyUrl.trim(),
      summary_plain: cleanSummary,
      employment_type: employmentType,
      work_mode: workMode,
      experience_level: experienceLevel,
      field: field.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      country_code: "IN",
      currency: "INR",
      pay_min: Number.isFinite(parsedMin) ? parsedMin : null,
      pay_max: Number.isFinite(parsedMax) ? parsedMax : null,
      pay_period:
        parsedMin !== null || parsedMax !== null ? payPeriod : null,
      is_unpaid: isUnpaid,
      is_gov_psu: isGovPsu,
      passout_years: passoutYears,
      gov_meta: govMeta && Object.keys(govMeta).length > 0 ? govMeta : null,
      deadline: deadline || null,
    });

    setSubmitting(false);

    if (error) {
      setFeedback(
        error.message.includes("Maximum 10 pending")
          ? "You already have 10 pending tickets waiting for review."
          : `Could not submit ticket: ${error.message}`
      );
      return;
    }

    setTitle("");
    setCompany("");
    setApplyUrl("");
    setSummary("");
    setField("");
    setCity("");
    setStateName("");
    setDeadline("");
    setPayMin("");
    setPayMax("");
    setOfficialFee("");
    setVacancies("");
    setPassoutYearsText("");
    setIsUnpaid(false);
    setIsGovPsu(false);
    setFeedback("Ticket submitted! An admin will verify the link before publishing.");
    await loadMyTickets(userId);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Submit an Opportunity
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Found a legit internship, fresher job, freelance gig, campus drive, or
          Gov/PSU notice? Send it as a ticket — an admin verifies every link
          before it appears publicly.
        </p>

        {loading ? (
          <div className="mt-8 h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : !userId ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-slate-900">
              Sign in with Google to submit an opening.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Accounts help prevent spam and let you track ticket approval status.
            </p>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSubmit}
              className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                No private “registration fee,” “training fee,” or WhatsApp task
                scams — tickets asking candidates to pay private employers are
                rejected immediately.
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-700">
                  Role / Opening Title *
                  <input
                    required
                    minLength={3}
                    maxLength={200}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Marketing Intern"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="text-xs font-medium text-slate-700">
                  Company / Organization *
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Acme Studio or ISRO"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-700">
                Official Application URL (https://...) *
                <input
                  required
                  type="url"
                  value={applyUrl}
                  onChange={(e) => setApplyUrl(e.target.value)}
                  placeholder="https://company.com/careers/..."
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Short summary (plain text, max 500 chars) *
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Key role details, eligibility, duration, or stipend notes…"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700">
                  Type
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="internship">Internship</option>
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="freelance">Freelance</option>
                    <option value="contract">Contract</option>
                    <option value="apprenticeship">Apprenticeship</option>
                    <option value="graduate_trainee">Graduate Trainee</option>
                    <option value="gov_psu">Gov / PSU</option>
                  </select>
                </label>

                <label className="text-xs font-medium text-slate-700">
                  Work Mode
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </label>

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
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700">
                  City (optional)
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  State (optional)
                  <input
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Karnataka"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Field / Stream (optional)
                  <input
                    value={field}
                    onChange={(e) => setField(e.target.value)}
                    placeholder="e.g. Marketing, Finance"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-700">
                Passout / Batch Year(s) (optional, comma-separated)
                <input
                  value={passoutYearsText}
                  onChange={(e) => setPassoutYearsText(e.target.value)}
                  placeholder="e.g. 2026, 2027"
                  className="mt-1 min-h-[40px] w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-4">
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
                <label className="text-xs font-medium text-slate-700">
                  Deadline
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isUnpaid}
                    onChange={(e) => setIsUnpaid(e.target.checked)}
                  />
                  Unpaid internship
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isGovPsu}
                    onChange={(e) => {
                      setIsGovPsu(e.target.checked);
                      if (e.target.checked) setEmploymentType("gov_psu");
                    }}
                  />
                  Government / PSU posting
                </label>
              </div>

              {isGovPsu && (
                <div className="grid gap-3 rounded-lg border border-sky-100 bg-sky-50/60 p-4 sm:grid-cols-2">
                  <input
                    placeholder="Vacancies (optional)"
                    value={vacancies}
                    onChange={(e) => setVacancies(e.target.value)}
                    className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Official exam fee (optional)"
                    value={officialFee}
                    onChange={(e) => setOfficialFee(e.target.value)}
                    className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  {submitting ? "Submitting…" : "Submit ticket for review"}
                </button>
                {feedback && (
                  <p className="text-sm text-slate-700">{feedback}</p>
                )}
              </div>
            </form>

            {/* User's own ticket history */}
            <section className="mt-8">
              <h2 className="text-base font-semibold text-slate-900">
                My Submitted Tickets ({myTickets.length})
              </h2>
              {myTickets.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  You haven’t submitted any openings yet.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {myTickets.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-slate-900">
                          {t.title} —{" "}
                          <span className="font-normal text-slate-600">
                            {t.company_name}
                          </span>
                        </p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            t.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : t.status === "rejected"
                                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {t.status === "approved"
                            ? "Approved & Live"
                            : t.status === "rejected"
                              ? "Not approved"
                              : "Pending review"}
                        </span>
                      </div>
                      {t.admin_note && (
                        <p className="mt-1.5 text-xs text-slate-600">
                          Admin note: {t.admin_note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
