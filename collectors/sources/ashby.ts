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

interface SeedCompany {
  token: string;
  companyName: string;
  industry?: string;
}

interface AshbyJob {
  id: string;
  title?: string;
  location?: string;
  secondaryLocations?: Array<{ location?: string }>;
  department?: string;
  team?: string;
  employmentType?: string;
  isRemote?: boolean;
  jobUrl?: string;
  applyUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
  publishedAt?: string;
}

interface AshbyResponse {
  jobs?: AshbyJob[];
}

function loadAshbySeeds(): SeedCompany[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    ashby?: SeedCompany[];
  };
  return parsed.ashby ?? [];
}

export const ashbyConnector: SourceConnector = {
  id: "ashby",

  async run(): Promise<ConnectorResult> {
    const seeds = loadAshbySeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(500);

      const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(seed.token)}`;

      try {
        const data = await fetchJsonWithTimeout<AshbyResponse>(url);
        const jobs = Array.isArray(data.jobs) ? data.jobs : [];
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.title ?? "").trim();
          const applyUrl = job.applyUrl ?? job.jobUrl ?? "";
          if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

          const locPrimary = job.location ?? "";
          const secondary = (job.secondaryLocations ?? [])
            .map((s) => s.location ?? "")
            .filter(Boolean);
          if (!isIndiaEligible(locPrimary, secondary, { title })) continue;

          const externalId = `${seed.token}:${job.id}`;
          const rawDesc = job.descriptionPlain || job.descriptionHtml;
          const fullPlain = stripHtmlToPlainText(rawDesc, 4000);
          const summaryPlain = stripHtmlToPlainText(rawDesc, 500);
          const passoutYears = extractPassoutYears(title, fullPlain);
          const combinedLoc = `${locPrimary} ${secondary.join(" ")}`;
          const { city, state } = parseIndianLocation(combinedLoc);
          const workMode = job.isRemote
            ? "remote"
            : inferWorkMode(combinedLoc, title);
          const field = inferFieldFromTitle(
            title,
            summaryPlain,
            job.department ?? job.team ?? null
          );
          const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

          rawRecords.push({
            source_id: "ashby",
            external_id: externalId,
            payload: { company: seed.companyName, id: job.id, title, location: locPrimary, secondary, department: job.department, publishedAt: job.publishedAt },
          });

          listings.push({
            source_id: "ashby",
            external_id: externalId,
            title,
            company_name: seed.companyName,
            summary_plain: summaryPlain,
            apply_url: applyUrl,
            attribution_name: `${seed.companyName} Careers`,
            attribution_url: `https://jobs.ashbyhq.com/${seed.token}`,
            employment_type: inferEmploymentType(
              title,
              job.employmentType ?? null,
              summaryPlain
            ),
            work_mode: workMode,
            field,
            industry: seed.industry ?? null,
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
            is_unpaid: inferIsUnpaid(`${title} ${summaryPlain}`),
            is_gov_psu: false,
            gov_meta: null,
            deadline: null,
            posted_at: job.publishedAt ?? null,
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
        warnings.push(`ashby:${seed.token} failed — ${msg}`);
      }
    }

    return {
      sourceId: "ashby",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
