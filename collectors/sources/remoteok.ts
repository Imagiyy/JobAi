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

interface RemoteOkItem {
  id?: string | number;
  url?: string;
  apply_url?: string;
  position?: string;
  company?: string;
  location?: string;
  tags?: string[];
  description?: string;
  date?: string;
  salary_min?: number;
  salary_max?: number;
}

export const remoteOkConnector: SourceConnector = {
  id: "remoteok",

  async run(): Promise<ConnectorResult> {
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];

    try {
      const items = await fetchJsonWithTimeout<RemoteOkItem[]>(
        "https://remoteok.com/api"
      );
      if (!Array.isArray(items)) {
        return { sourceId: "remoteok", fetchedCount: 0, listings, rawRecords, warnings };
      }

      const jobs = items.filter((item) => item && item.id && item.position);

      for (const job of jobs) {
        const title = (job.position ?? "").trim();
        const companyName = (job.company ?? "Unknown Company").trim();
        const applyUrl = job.url ?? job.apply_url ?? "";
        if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

        const locationText = (job.location ?? "").trim() || "Worldwide";
        if (!isIndiaEligible(locationText, [], { title })) continue;

        const externalId = String(job.id);
        const fullPlain = stripHtmlToPlainText(job.description, 4000);
        const summaryPlain = stripHtmlToPlainText(job.description, 500);
        const passoutYears = extractPassoutYears(title, fullPlain);
        const { city, state } = parseIndianLocation(locationText);
        const tags = Array.isArray(job.tags) ? job.tags.join(" ") : "";
        const field = inferFieldFromTitle(title, summaryPlain, job.tags?.[0] ?? null);
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);
        const payMin =
          typeof job.salary_min === "number" && job.salary_min > 0
            ? job.salary_min
            : null;
        const payMax =
          typeof job.salary_max === "number" && job.salary_max > 0
            ? job.salary_max
            : null;

        rawRecords.push({
          source_id: "remoteok",
          external_id: externalId,
          payload: { id: job.id, position: title, company: companyName, location: locationText, tags: job.tags, date: job.date },
        });

        listings.push({
          source_id: "remoteok",
          external_id: externalId,
          title,
          company_name: companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: "Remote OK",
          attribution_url: "https://remoteok.com",
          employment_type: inferEmploymentType(title, tags, summaryPlain),
          work_mode: "remote",
          field,
          industry: null,
          experience_level: inferExperienceLevel(title, summaryPlain),
          education_level: "any",
          passout_years: passoutYears,
          city,
          state,
          country_code: "IN",
          currency: "USD",
          pay_min: payMin,
          pay_max: payMax,
          pay_period: payMin !== null || payMax !== null ? "annual" : null,
          is_unpaid: inferIsUnpaid(`${title} ${summaryPlain}`),
          is_gov_psu: false,
          gov_meta: null,
          deadline: null,
          posted_at: job.date ? new Date(job.date).toISOString() : null,
          scam_flag: scamFlag,
          scam_reason: scamReason,
          dedup_key: buildDedupKey(companyName, title, city ?? "remote"),
          listing_origin: "feed",
        });
      }

      return {
        sourceId: "remoteok",
        fetchedCount: jobs.length,
        listings,
        rawRecords,
        warnings,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`remoteok failed — ${msg}`);
      return { sourceId: "remoteok", fetchedCount: 0, listings, rawRecords, warnings };
    }
  },
};
