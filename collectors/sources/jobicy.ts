import {
  buildDedupKey,
  checkScamFlags,
  extractPassoutYears,
  fetchJsonWithTimeout,
  inferEmploymentType,
  inferExperienceLevel,
  inferFieldFromTitle,
  inferIsUnpaid,
  isIndiaEligible,
  isLikelyTestPosting,
  isSafeHttpUrl,
  parseIndianLocation,
  stripHtmlToPlainText,
} from "../normalize";
import type {
  ConnectorResult,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
} from "../types";

interface JobicyJob {
  id?: number;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobIndustry?: string[];
  jobType?: string[];
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  annualSalaryMin?: number | string | null;
  annualSalaryMax?: number | string | null;
  salaryCurrency?: string | null;
}

interface JobicyResponse {
  jobs?: JobicyJob[];
}

function parseOptionalNumber(val: number | string | null | undefined): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim()) {
    const num = Number(val.replace(/,/g, ""));
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export const jobicyConnector: SourceConnector = {
  id: "jobicy",

  async run(): Promise<ConnectorResult> {
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];

    const url = "https://jobicy.com/api/v2/remote-jobs?count=50&geo=india";

    try {
      const data = await fetchJsonWithTimeout<JobicyResponse>(url);
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];

      for (const job of jobs) {
        const title = (job.jobTitle ?? "").trim();
        const companyName = (job.companyName ?? "Unknown Company").trim();
        const applyUrl = job.url ?? "";
        if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

        const geo = job.jobGeo ?? "India";
        if (!isIndiaEligible(geo, [], { title })) continue;

        const externalId = String(job.id ?? applyUrl).slice(0, 200);
        const fullPlain = stripHtmlToPlainText(
          job.jobDescription || job.jobExcerpt,
          4000
        );
        const summaryPlain = stripHtmlToPlainText(
          job.jobExcerpt || job.jobDescription,
          500
        );
        const passoutYears = extractPassoutYears(title, fullPlain);
        const { city, state } = parseIndianLocation(geo);
        const rawType = Array.isArray(job.jobType) ? job.jobType.join(" ") : null;
        const payMin = parseOptionalNumber(job.annualSalaryMin);
        const payMax = parseOptionalNumber(job.annualSalaryMax);
        const field = inferFieldFromTitle(
          title,
          summaryPlain,
          job.jobIndustry?.[0] ?? null
        );
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "jobicy",
          external_id: externalId,
          payload: { id: job.id, jobTitle: title, companyName, jobGeo: geo, jobType: job.jobType, pubDate: job.pubDate },
        });

        listings.push({
          source_id: "jobicy",
          external_id: externalId,
          title,
          company_name: companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: "Jobicy",
          attribution_url: "https://jobicy.com",
          employment_type: inferEmploymentType(title, rawType, summaryPlain),
          work_mode: "remote",
          field,
          industry: job.jobIndustry?.[0] ?? null,
          experience_level: inferExperienceLevel(
            `${title} ${job.jobLevel ?? ""}`,
            summaryPlain
          ),
          education_level: "any",
          passout_years: passoutYears,
          city,
          state,
          country_code: "IN",
          currency: job.salaryCurrency?.trim() || "USD",
          pay_min: payMin,
          pay_max: payMax,
          pay_period: payMin !== null || payMax !== null ? "annual" : null,
          is_unpaid: inferIsUnpaid(`${title} ${summaryPlain}`),
          is_gov_psu: false,
          gov_meta: null,
          deadline: null,
          posted_at: job.pubDate ? new Date(job.pubDate).toISOString() : null,
          scam_flag: scamFlag,
          scam_reason: scamReason,
          dedup_key: buildDedupKey(companyName, title, city ?? "remote"),
          listing_origin: "feed",
        });
      }

      return {
        sourceId: "jobicy",
        fetchedCount: jobs.length,
        listings,
        rawRecords,
        warnings,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`jobicy failed — ${msg}`);
      return {
        sourceId: "jobicy",
        fetchedCount: 0,
        listings,
        rawRecords,
        warnings,
      };
    }
  },
};
