import {
  buildDedupKey,
  checkScamFlags,
  extractPassoutYears,
  fetchJsonWithTimeout,
  inferEmploymentType,
  inferExperienceLevel,
  inferFieldFromTitle,
  inferIsUnpaid,
  inferWorkMode,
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

interface AmazonJob {
  id_icims?: string;
  job_path?: string;
  title?: string;
  company_name?: string;
  location?: string;
  city?: string;
  state?: string;
  country_code?: string;
  description_short?: string;
  basic_qualifications?: string;
  preferred_qualifications?: string;
  job_category?: string;
  business_category?: string;
  job_schedule_type?: string;
  posted_date?: string;
}

interface AmazonSearchResponse {
  hits?: number;
  jobs?: AmazonJob[];
}

const QUERIES: Array<{ label: string; qs: string; maxPages: number }> = [
  { label: "intern", qs: "normalized_country_code%5B%5D=IND&base_query=intern&sort=recent", maxPages: 3 },
  { label: "embedded", qs: "normalized_country_code%5B%5D=IND&base_query=embedded&sort=recent", maxPages: 2 },
  { label: "hardware", qs: "normalized_country_code%5B%5D=IND&base_query=hardware&sort=recent", maxPages: 2 },
  { label: "electrical", qs: "normalized_country_code%5B%5D=IND&base_query=electrical&sort=recent", maxPages: 2 },
  { label: "software-recent", qs: "normalized_country_code%5B%5D=IND&category%5B%5D=software-development&sort=recent", maxPages: 3 },
];

export const amazonJobsConnector: SourceConnector = {
  id: "amazon_jobs",

  async run(): Promise<ConnectorResult> {
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    const seenIds = new Set<string>();
    const pageSize = 50;
    let fetchedCount = 0;

    for (const q of QUERIES) {
      for (let page = 0; page < q.maxPages; page++) {
        if (fetchedCount > 0) await sleep(500);
        const offset = page * pageSize;
        const url = `https://www.amazon.jobs/en/search.json?offset=${offset}&result_limit=${pageSize}&${q.qs}`;
        try {
          const data = await fetchJsonWithTimeout<AmazonSearchResponse>(url, {}, 12000, 2);
          const jobs = Array.isArray(data.jobs) ? data.jobs : [];
          fetchedCount += jobs.length;

          for (const job of jobs) {
            const id = String(job.id_icims ?? "").trim();
            const title = (job.title ?? "").trim();
            if (!id || !title || seenIds.has(id) || isLikelyTestPosting(title)) continue;

            const locText = [job.city, job.state, job.location, "India"]
              .filter(Boolean)
              .join(", ");
            if (
              (job.country_code ?? "").toUpperCase() !== "IND" &&
              !isIndiaEligible(locText, [], { title, strictIndiaOnly: true })
            ) {
              continue;
            }

            const applyUrl = job.job_path
              ? `https://www.amazon.jobs${job.job_path}`
              : `https://www.amazon.jobs/en/jobs/${encodeURIComponent(id)}`;
            if (!isSafeHttpUrl(applyUrl)) continue;

            seenIds.add(id);
            const fullRaw = [
              job.description_short ?? "",
              job.basic_qualifications ?? "",
              job.preferred_qualifications ?? "",
            ].join(" ");
            const fullPlain = stripHtmlToPlainText(fullRaw, 4000);
            const summaryPlain =
              stripHtmlToPlainText(fullRaw, 500) ||
              `Amazon hiring ${title} in ${job.city || job.location || "India"}`.slice(0, 500);

            const { city, state } = parseIndianLocation(locText);
            const workMode = inferWorkMode(locText, title);
            const field = inferFieldFromTitle(title, summaryPlain, job.job_category ?? null);
            const postedAt = job.posted_date
              ? (() => {
                  const d = new Date(job.posted_date);
                  return Number.isNaN(d.getTime()) ? null : d.toISOString();
                })()
              : null;
            const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

            rawRecords.push({
              source_id: "amazon_jobs",
              external_id: id,
              payload: {
                id_icims: id,
                title,
                city: job.city,
                state: job.state,
                job_category: job.job_category,
                posted_date: job.posted_date,
              },
            });

            listings.push({
              source_id: "amazon_jobs",
              external_id: id,
              title,
              company_name: (job.company_name ?? "Amazon").trim() || "Amazon",
              summary_plain: summaryPlain,
              apply_url: applyUrl,
              attribution_name: "Amazon Jobs",
              attribution_url: "https://www.amazon.jobs",
              employment_type: inferEmploymentType(
                title,
                job.job_schedule_type ?? null,
                summaryPlain
              ),
              work_mode: workMode,
              field,
              industry: "Cloud / Hardware / Embedded / Software / Retail",
              experience_level: inferExperienceLevel(title, fullPlain || summaryPlain),
              education_level: "any",
              passout_years: extractPassoutYears(title, fullPlain || summaryPlain),
              city,
              state,
              country_code: "IN",
              currency: "INR",
              pay_min: null,
              pay_max: null,
              pay_period: null,
              is_unpaid: inferIsUnpaid(`${title} ${summaryPlain}`),
              is_gov_psu: false,
              gov_meta: null,
              deadline: null,
              posted_at: postedAt,
              scam_flag: scamFlag,
              scam_reason: scamReason,
              dedup_key: buildDedupKey(
                "Amazon",
                title,
                city ?? (workMode === "remote" ? "remote" : "india")
              ),
              listing_origin: "feed",
            });
          }

          if (jobs.length < pageSize || offset + jobs.length >= (data.hits ?? 0)) break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`amazon_jobs (${q.label} p${page}) failed — ${msg}`);
          break;
        }
      }
    }

    console.log(`  [amazon_jobs] fetched=${fetchedCount}, kept=${listings.length}`);
    return {
      sourceId: "amazon_jobs",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
