import fs from "node:fs";
import path from "node:path";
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
} from "../normalize";
import type {
  ConnectorResult,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
  WorkMode,
} from "../types";

interface SeedCompany {
  token: string;
  companyName: string;
  industry?: string;
}

interface WorkableJob {
  shortcode?: string;
  title?: string;
  department?: string;
  url?: string;
  shortlink?: string;
  application_url?: string;
  city?: string;
  state?: string;
  country?: string;
  telecommuting?: boolean;
  published_on?: string;
  employment_type?: string;
}

interface WorkableResponse {
  name?: string;
  jobs?: WorkableJob[];
}

function loadWorkableSeeds(): SeedCompany[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    workable?: SeedCompany[];
  };
  return parsed.workable ?? [];
}

export const workableConnector: SourceConnector = {
  id: "workable",

  async run(): Promise<ConnectorResult> {
    const seeds = loadWorkableSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(800);

      const url = `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(seed.token)}`;

      try {
        const data = await fetchJsonWithTimeout<WorkableResponse>(url);
        const jobs = Array.isArray(data.jobs) ? data.jobs : [];
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.title ?? "").trim();
          const applyUrl = job.url ?? job.application_url ?? job.shortlink ?? "";
          if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

          const locText = [job.city, job.state, job.country].filter(Boolean).join(", ");
          if (!isIndiaEligible(locText, [], { title, strictIndiaOnly: true })) continue;

          const { city, state } = parseIndianLocation(locText);
          const workMode: WorkMode = job.telecommuting
            ? "remote"
            : city
              ? "onsite"
              : "unknown";
          const summaryBits = [
            `${seed.companyName} hiring ${title}`,
            locText ? `in ${locText}` : "in India",
            job.department ? `(${job.department})` : "",
            job.employment_type ? `· ${job.employment_type}` : "",
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500);

          const field = inferFieldFromTitle(title, summaryBits, job.department ?? null);
          const idPart = job.shortcode?.trim() || applyUrl;
          const externalId = `${seed.token}:${idPart}`.slice(0, 200);
          const { scamFlag, scamReason } = checkScamFlags(title, summaryBits, false);

          rawRecords.push({
            source_id: "workable",
            external_id: externalId,
            payload: { company: seed.companyName, job },
          });

          listings.push({
            source_id: "workable",
            external_id: externalId,
            title,
            company_name: seed.companyName,
            summary_plain: summaryBits,
            apply_url: applyUrl,
            attribution_name: `${seed.companyName} Careers`,
            attribution_url: `https://apply.workable.com/${encodeURIComponent(seed.token)}/`,
            employment_type: inferEmploymentType(
              title,
              job.employment_type ?? null,
              summaryBits
            ),
            work_mode: workMode,
            field,
            industry: seed.industry ?? null,
            experience_level: inferExperienceLevel(title, summaryBits),
            education_level: "any",
            passout_years: extractPassoutYears(title, summaryBits),
            city: city ?? (job.city?.trim() || null),
            state: state ?? (job.state?.trim() || null),
            country_code: "IN",
            currency: "INR",
            pay_min: null,
            pay_max: null,
            pay_period: null,
            is_unpaid: inferIsUnpaid(summaryBits),
            is_gov_psu: false,
            gov_meta: null,
            deadline: null,
            posted_at: job.published_on
              ? new Date(job.published_on).toISOString()
              : null,
            scam_flag: scamFlag,
            scam_reason: scamReason,
            dedup_key: buildDedupKey(
              seed.companyName,
              title,
              city ?? (workMode === "remote" ? "remote" : "india")
            ),
            listing_origin: "feed",
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        warnings.push(`workable:${seed.token} failed — ${msg}`);
      }
    }

    return {
      sourceId: "workable",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
