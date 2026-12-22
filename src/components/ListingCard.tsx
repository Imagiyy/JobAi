import { getCanonicalDomain } from "@/lib/fields";
import { isSafeHttpUrl } from "@/lib/supabasePublic";
import type { PublicListing } from "@/types/listing";
import type { TrackerStatus, UserListingAction } from "@/types/user";

const TYPE_LABELS: Record<string, string> = {
  internship: "Internship",
  full_time: "Full-time",
  part_time: "Part-time",
  freelance: "Freelance",
  contract: "Contract",
  apprenticeship: "Apprenticeship",
  graduate_trainee: "Graduate Trainee",
  gov_psu: "Gov / PSU",
  other: "Other",
};

const WORK_MODE_LABELS: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
  unknown: "Mode not listed",
};

const EXP_LABELS: Record<string, string> = {
  student: "Student / Intern",
  fresher: "Fresher (0–1 yr)",
  junior: "Junior (1–3 yrs)",
  mid: "Mid (3–5 yrs)",
  senior: "Senior (5+ yrs)",
  any: "Experience not specified",
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatPay(listing: PublicListing): string | null {
  if (listing.is_unpaid) return "Unpaid";
  if (listing.pay_min === null && listing.pay_max === null) return null;

  const fmt = (n: number) =>
    new Intl.NumberFormat(listing.currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: listing.currency || "INR",
      maximumFractionDigits: 0,
    }).format(n);

  const periodSuffix =
    listing.pay_period === "monthly"
      ? "/mo"
      : listing.pay_period === "hourly"
        ? "/hr"
        : listing.pay_period === "annual"
          ? "/yr"
          : "";

  if (listing.pay_min !== null && listing.pay_max !== null) {
    return `${fmt(listing.pay_min)} – ${fmt(listing.pay_max)}${periodSuffix}`;
  }
  const single = listing.pay_min ?? listing.pay_max!;
  return `${fmt(single)}${periodSuffix}`;
}

export function ListingCard({
  listing,
  matchScore,
  action,
  onToggleBookmark,
  onToggleHide,
  onStatusChange,
  onReport,
  isExpired,
}: {
  listing: PublicListing;
  matchScore?: number | null;
  action?: UserListingAction;
  onToggleBookmark?: (listingId: string) => void;
  onToggleHide?: (listingId: string) => void;
  onStatusChange?: (listingId: string, status: TrackerStatus) => void;
  onReport?: (listing: PublicListing) => void;
  isExpired?: boolean;
}) {
  const safeApplyUrl = isSafeHttpUrl(listing.apply_url) ? listing.apply_url : null;
  const safeAttributionUrl = isSafeHttpUrl(listing.attribution_url)
    ? listing.attribution_url
    : null;
  const domainLabel = getCanonicalDomain(listing);
  const locationParts = [listing.city, listing.state].filter(Boolean);
  const locationText =
    locationParts.length > 0
      ? locationParts.join(", ")
      : listing.work_mode === "remote"
        ? "Remote (India / Worldwide)"
        : "India (city not listed)";

  const postedDate = formatDate(listing.posted_at);
  const deadlineDate = formatDate(listing.deadline);
  const payText = formatPay(listing);
  const isSample = listing.title.startsWith("[SAMPLE]");
  const bookmarked = action?.is_bookmarked ?? false;
  const trackerStatus = action?.tracker_status ?? "none";

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {typeof matchScore === "number" && (
              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                {matchScore}% match
              </span>
            )}
            {isExpired && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                Expired
              </span>
            )}
            {listing.is_gov_psu && (
              <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                Gov / PSU
              </span>
            )}
            {isSample && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                Prototype Sample
              </span>
            )}
            {!(listing.is_gov_psu && listing.employment_type === "gov_psu") && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-100">
                {TYPE_LABELS[listing.employment_type] ?? listing.employment_type}
              </span>
            )}
            {domainLabel !== "Other" && !listing.is_gov_psu && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                {domainLabel}
              </span>
            )}
            {listing.branches && listing.branches.length > 0 &&
              listing.branches.slice(0, 3).map((br) => (
                <span
                  key={br}
                  className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-medium text-cyan-800 ring-1 ring-cyan-200"
                >
                  {br}
                </span>
              ))}
            {listing.work_mode === "remote" && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                Remote
              </span>
            )}
            {listing.is_unpaid && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                Unpaid
              </span>
            )}
            {listing.passout_years && listing.passout_years.length > 0 && (
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-800 ring-1 ring-violet-200">
                Batch {listing.passout_years.join(", ")}
              </span>
            )}
          </div>

          <h2 className="mt-2 text-lg font-semibold leading-snug text-slate-900">
            {listing.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-700">
            {listing.company_name}
            <span className="mx-2 text-slate-300">•</span>
            <span className="font-normal text-slate-600">{locationText}</span>
          </p>
        </div>

        {payText && (
          <div
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${
              listing.is_unpaid
                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                : "bg-slate-100 text-slate-800"
            }`}
          >
            {payText}
          </div>
        )}
      </div>

      {listing.summary_plain && (
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
          {listing.summary_plain}
        </p>
      )}

      {listing.is_gov_psu && listing.gov_meta && (
        <dl className="mt-3 grid gap-2 rounded-lg border border-sky-100 bg-sky-50/60 p-3 text-xs text-slate-700 sm:grid-cols-2">
          {listing.gov_meta.vacancies && (
            <div>
              <dt className="font-semibold text-sky-900">Vacancies</dt>
              <dd>{listing.gov_meta.vacancies}</dd>
            </div>
          )}
          {listing.gov_meta.official_fee && (
            <div>
              <dt className="font-semibold text-sky-900">Official Exam Fee</dt>
              <dd>{listing.gov_meta.official_fee}</dd>
            </div>
          )}
          {listing.gov_meta.age_limit_note && (
            <div>
              <dt className="font-semibold text-sky-900">Age Limit Note</dt>
              <dd>{listing.gov_meta.age_limit_note}</dd>
            </div>
          )}
          {listing.gov_meta.ad_number && (
            <div>
              <dt className="font-semibold text-sky-900">Notice / Ref</dt>
              <dd>{listing.gov_meta.ad_number}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>{WORK_MODE_LABELS[listing.work_mode] ?? listing.work_mode}</span>
          {listing.experience_level !== "any" && (
            <span>· {EXP_LABELS[listing.experience_level] ?? listing.experience_level}</span>
          )}
          {deadlineDate && (
            <span className="font-medium text-rose-700">
              · Deadline: {deadlineDate}
            </span>
          )}
          {postedDate && <span>· Posted {postedDate}</span>}
          <span>
            · Source:{" "}
            {safeAttributionUrl ? (
              <a
                href={safeAttributionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800"
              >
                {listing.attribution_name}
              </a>
            ) : (
              listing.attribution_name
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleBookmark && (
            <button
              type="button"
              aria-pressed={bookmarked}
              onClick={() => onToggleBookmark(listing.id)}
              className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                bookmarked
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {bookmarked ? "Saved" : "Save"}
            </button>
          )}

          {onStatusChange && (
            <select
              aria-label="Application status"
              value={trackerStatus}
              onChange={(e) =>
                onStatusChange(listing.id, e.target.value as TrackerStatus)
              }
              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="none">Track…</option>
              <option value="saved">Saved</option>
              <option value="applied">Applied</option>
              <option value="interviewing">Interviewing</option>
              <option value="offer">Offer</option>
              <option value="rejected">Rejected</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          )}

          {onToggleHide && (
            <button
              type="button"
              onClick={() => onToggleHide(listing.id)}
              className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              Hide
            </button>
          )}

          {onReport && (
            <button
              type="button"
              onClick={() => onReport(listing)}
              className="min-h-[36px] rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-700"
              title="Report broken link or scam"
            >
              Report
            </button>
          )}

          {safeApplyUrl ? (
            <a
              href={safeApplyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 sm:text-sm"
            >
              Apply ↗
            </a>
          ) : (
            <span className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-medium text-slate-500">
              Link unavailable
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
