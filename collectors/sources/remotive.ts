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
  parseSalaryText,
  stripHtmlToPlainText,
} from "../normalize";
import type {
  ConnectorResult,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
} from "../types";

interface RemotiveJob {
  id?: number;
  url?: string;
  title?: string;
  company_name?: string;
  category?: string;
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

interface RemotiveResponse {
  jobs?: RemotiveJob[];
}

export const remotiveConnector: SourceConnector = {
  id: "remotive",

  async run(): Promise<ConnectorResult> {
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];

    const url = "https://remotive.com/api/remote-jobs?limit=150";

    try {
      const data = await fetchJsonWithTimeout<RemotiveResponse>(url);
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];

      for (const job of jobs) {
        const title = (job.title ?? "").trim();
        const companyName = (job.company_name ?? "Unknown Company").trim();
        const applyUrl = job.url ?? "";
        if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

        const locationText = job.candidate_required_location ?? "";
        if (!isIndiaEligible(locationText, [], { title })) continue;

        const externalId = String(job.id ?? applyUrl).slice(0, 200);
        const fullPlain = stripHtmlToPlainText(job.description, 4000);
        const summaryPlain = stripHtmlToPlainText(job.description, 500);
        const passoutYears = extractPassoutYears(title, fullPlain);
        const { city, state } = parseIndianLocation(locationText);
        const salary = parseSalaryText(job.salary, "USD");
        const field = inferFieldFromTitle(title, summaryPlain, job.category ?? null);
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "remotive",
          external_id: externalId,
          payload: { id: job.id, title, company_name: companyName, category: job.category, salary: job.salary, candidate_required_location: locationText, publication_date: job.publication_date },
        });

        listings.push({
          source_id: "remotive",
          external_id: externalId,
          title,
          company_name: companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: "Remotive",
          attribution_url: "https://remotive.com",
          employment_type: inferEmploymentType(
            title,
            job.job_type ?? null,
            summaryPlain
          ),
          work_mode: "remote",
          field,
          industry: job.category ?? null,
          experience_level: inferExperienceLevel(title, summaryPlain),
          education_level: "any",
          passout_years: passoutYears,
          city,
          state,
          country_code: "IN",
          currency: salary.currency,
          pay_min: salary.pay_min,
          pay_max: salary.pay_max,
          pay_period: salary.pay_period,
          is_unpaid: inferIsUnpaid(`${title} ${summaryPlain} ${job.salary ?? ""}`),
          is_gov_psu: false,
          gov_meta: null,
          deadline: null,
          posted_at: job.publication_date
            ? new Date(job.publication_date).toISOString()
            : null,
          scam_flag: scamFlag,
          scam_reason: scamReason,
          dedup_key: buildDedupKey(companyName, title, city ?? "remote"),
          listing_origin: "feed",
        });
      }

      return {
        sourceId: "remotive",
        fetchedCount: jobs.length,
        listings,
        rawRecords,
        warnings,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`remotive failed — ${msg}`);
      return {
        sourceId: "remotive",
        fetchedCount: 0,
        listings,
        rawRecords,
        warnings,
      };
    }
  },
};
