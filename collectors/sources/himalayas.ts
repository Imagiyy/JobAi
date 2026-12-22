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
  sleep,
  stripHtmlToPlainText,
} from "../normalize";
import type {
  ConnectorResult,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
} from "../types";

interface HimalayasJob {
  guid?: string;
  title?: string;
  companyName?: string;
  excerpt?: string;
  description?: string;
  employmentType?: string;
  seniority?: string[];
  categories?: string[];
  locationRestrictions?: string[];
  applicationLink?: string;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string | null;
  pubDate?: number;
}

interface HimalayasResponse {
  jobs?: HimalayasJob[];
  nextCursor?: string | null;
}

const MAX_PAGES = 6;

export const himalayasConnector: SourceConnector = {
  id: "himalayas",

  async run(): Promise<ConnectorResult> {
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    try {
      let cursor: string | null = null;
      for (let page = 0; page < MAX_PAGES; page++) {
        if (page > 0) await sleep(800);
        const url = cursor
          ? `https://himalayas.app/jobs/api?limit=20&cursor=${encodeURIComponent(cursor)}`
          : "https://himalayas.app/jobs/api?limit=20";

        const data: HimalayasResponse =
          await fetchJsonWithTimeout<HimalayasResponse>(url);
        const jobs = Array.isArray(data.jobs) ? data.jobs : [];
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.title ?? "").trim();
          const companyName = (job.companyName ?? "Unknown Company").trim();
          const applyUrl = job.applicationLink ?? "";
          if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

          const restrictions = Array.isArray(job.locationRestrictions)
            ? job.locationRestrictions
            : [];
          const locationSummary =
            restrictions.length > 0 ? restrictions.join(", ") : "Remote Worldwide";
          if (!isIndiaEligible(locationSummary, restrictions, { title })) continue;

          const externalId = (job.guid ?? applyUrl).slice(0, 200);
          const fullPlain = stripHtmlToPlainText(
            job.description || job.excerpt,
            4000
          );
          const summaryPlain = stripHtmlToPlainText(
            job.excerpt || job.description,
            500
          );
          const passoutYears = extractPassoutYears(title, fullPlain);
          const { city, state } = parseIndianLocation(locationSummary);
          const field = inferFieldFromTitle(
            title,
            summaryPlain,
            job.categories?.[0] ?? null
          );
          const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);
          const postedAt =
            typeof job.pubDate === "number" && Number.isFinite(job.pubDate)
              ? new Date(job.pubDate * 1000).toISOString()
              : null;

          rawRecords.push({
            source_id: "himalayas",
            external_id: externalId,
            payload: { guid: job.guid, title, companyName, employmentType: job.employmentType, locationRestrictions: restrictions, pubDate: job.pubDate },
          });

          listings.push({
            source_id: "himalayas",
            external_id: externalId,
            title,
            company_name: companyName,
            summary_plain: summaryPlain,
            apply_url: applyUrl,
            attribution_name: "Himalayas",
            attribution_url: "https://himalayas.app",
            employment_type: inferEmploymentType(
              title,
              job.employmentType ?? null,
              summaryPlain
            ),
            work_mode: "remote",
            field,
            industry: null,
            experience_level: inferExperienceLevel(
              `${title} ${(job.seniority ?? []).join(" ")}`,
              summaryPlain
            ),
            education_level: "any",
            passout_years: passoutYears,
            city,
            state,
            country_code: "IN",
            currency: job.currency?.trim() || "USD",
            pay_min: typeof job.minSalary === "number" ? job.minSalary : null,
            pay_max: typeof job.maxSalary === "number" ? job.maxSalary : null,
            pay_period:
              typeof job.minSalary === "number" || typeof job.maxSalary === "number"
                ? "annual"
                : null,
            is_unpaid: inferIsUnpaid(`${title} ${summaryPlain}`),
            is_gov_psu: false,
            gov_meta: null,
            deadline: null,
            posted_at: postedAt,
            scam_flag: scamFlag,
            scam_reason: scamReason,
            dedup_key: buildDedupKey(companyName, title, city ?? "remote"),
            listing_origin: "feed",
          });
        }

        cursor = data.nextCursor ?? null;
        if (!cursor || jobs.length === 0) break;
      }

      return {
        sourceId: "himalayas",
        fetchedCount,
        listings,
        rawRecords,
        warnings,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`himalayas failed — ${msg}`);
      return {
        sourceId: "himalayas",
        fetchedCount: 0,
        listings,
        rawRecords,
        warnings,
      };
    }
  },
};
