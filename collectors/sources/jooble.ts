import {
  buildDedupKey,
  checkScamFlags,
  extractPassoutYears,
  fetchJsonWithTimeout,
  inferEmploymentType,
  inferExperienceLevel,
  inferIsUnpaid,
  inferWorkMode,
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

interface JoobleJob {
  id?: string | number;
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  source?: string;
  type?: string;
  link?: string;
  company?: string;
  updated?: string;
}

interface JoobleResponse {
  totalCount?: number;
  jobs?: JoobleJob[];
}

// 20 focused India queries × 2 cloud runs/day = 40 req/day (well under Jooble's ~100/day free cap).
const DEFAULT_QUERIES = [
  { keywords: "internship", location: "India", page: 1 },
  { keywords: "fresher", location: "India", page: 1 },
  { keywords: "marketing intern", location: "India", page: 1 },
  { keywords: "hr finance intern", location: "India", page: 1 },
  { keywords: "content writer freelance", location: "India", page: 1 },
  { keywords: "part time", location: "India", page: 1 },
  { keywords: "sales executive fresher", location: "India", page: 1 },
  { keywords: "accountant fresher", location: "India", page: 1 },
  { keywords: "graphic designer intern", location: "India", page: 1 },
  { keywords: "operations associate fresher", location: "India", page: 1 },
  { keywords: "data analyst intern", location: "India", page: 1 },
  { keywords: "teacher tutor part time", location: "India", page: 1 },
  { keywords: "intern", location: "Bengaluru", page: 1 },
  { keywords: "intern", location: "Mumbai", page: 1 },
  { keywords: "intern", location: "Delhi", page: 1 },
  { keywords: "intern", location: "Hyderabad", page: 1 },
  { keywords: "intern", location: "Pune", page: 1 },
  { keywords: "intern", location: "Chennai", page: 1 },
  { keywords: "work from home fresher", location: "India", page: 1 },
  { keywords: "customer support fresher", location: "India", page: 1 },
];

export const joobleConnector: SourceConnector = {
  id: "jooble",

  async run(): Promise<ConnectorResult> {
    const apiKey = process.env.JOOBLE_API_KEY?.trim();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];

    if (!apiKey) {
      warnings.push("jooble skipped — JOOBLE_API_KEY is not set in environment.");
      return {
        sourceId: "jooble",
        fetchedCount: 0,
        listings,
        rawRecords,
        warnings,
      };
    }

    // IMPORTANT: Jooble puts the API key in the URL path. NEVER log this URL or raw key.
    const endpoint = `https://jooble.org/api/${encodeURIComponent(apiKey)}`;
    const seenIds = new Set<string>();
    let fetchedCount = 0;

    for (let i = 0; i < DEFAULT_QUERIES.length; i++) {
      const q = DEFAULT_QUERIES[i];
      if (i > 0) await sleep(500);

      try {
        const data = await fetchJsonWithTimeout<JoobleResponse>(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(q),
        });

        const jobs = Array.isArray(data.jobs) ? data.jobs : [];
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.title ?? "").trim();
          const applyUrl = job.link ?? "";
          if (!title || !isSafeHttpUrl(applyUrl)) continue;

          // Extract exact ID string from URL path because JSON.parse rounds 64-bit integer job.id values.
          const idFromLink = applyUrl.match(/\/(?:desc|away)\/(-?\d+)/)?.[1];
          const externalId = (idFromLink ?? String(job.id ?? applyUrl)).slice(0, 200);
          if (seenIds.has(externalId)) continue;
          seenIds.add(externalId);

          const companyName = (job.company ?? "Not Listed").trim() || "Not Listed";
          const locationText = job.location ?? "India";
          const summaryPlain = stripHtmlToPlainText(job.snippet, 500);
          const passoutYears = extractPassoutYears(title, summaryPlain);
          const { city, state } = parseIndianLocation(locationText);
          const workMode = inferWorkMode(locationText, title);
          const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

          rawRecords.push({
            source_id: "jooble",
            external_id: externalId,
            payload: job,
          });

          listings.push({
            source_id: "jooble",
            external_id: externalId,
            title,
            company_name: companyName,
            summary_plain: summaryPlain,
            apply_url: applyUrl,
            attribution_name: job.source ? `${job.source} via Jooble` : "Jooble",
            attribution_url: "https://jooble.org",
            employment_type: inferEmploymentType(
              title,
              job.type ?? q.keywords,
              summaryPlain
            ),
            work_mode: workMode,
            field: null,
            industry: null,
            experience_level: inferExperienceLevel(title, summaryPlain),
            education_level: "any",
            passout_years: passoutYears,
            city,
            state,
            country_code: "IN",
            currency: "INR",
            pay_min: null,
            pay_max: null,
            pay_period: null,
            is_unpaid: inferIsUnpaid(`${title} ${summaryPlain} ${job.salary ?? ""}`),
            is_gov_psu: false,
            gov_meta: null,
            deadline: null,
            posted_at: job.updated ? new Date(job.updated).toISOString() : null,
            scam_flag: scamFlag,
            scam_reason: scamReason,
            dedup_key: buildDedupKey(
              companyName,
              title,
              city ?? (workMode === "remote" ? "remote" : "india")
            ),
            listing_origin: "feed",
          });
        }
      } catch (err) {
        // Redact any accidental URL/key string before recording the warning.
        const rawMsg = err instanceof Error ? err.message : String(err);
        const safeMsg = rawMsg.split(apiKey).join("[REDACTED]");
        warnings.push(`jooble query "${q.keywords}" failed — ${safeMsg}`);
      }
    }

    return {
      sourceId: "jooble",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
