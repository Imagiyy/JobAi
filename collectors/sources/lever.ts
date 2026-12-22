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

interface LeverPosting {
  id: string;
  text?: string;
  hostedUrl?: string;
  applyUrl?: string;
  categories?: {
    commitment?: string;
    department?: string;
    location?: string;
    team?: string;
    allLocations?: string[];
  };
  workplaceType?: string;
  descriptionPlain?: string;
  description?: string;
  createdAt?: number;
}

function loadLeverSeeds(): SeedCompany[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    lever?: SeedCompany[];
  };
  return parsed.lever ?? [];
}

export const leverConnector: SourceConnector = {
  id: "lever",

  async run(): Promise<ConnectorResult> {
    const seeds = loadLeverSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(500);

      const url = `https://api.lever.co/v0/postings/${encodeURIComponent(seed.token)}?mode=json`;

      try {
        const jobs = await fetchJsonWithTimeout<LeverPosting[]>(url);
        if (!Array.isArray(jobs)) continue;
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.text ?? "").trim();
          const applyUrl = job.applyUrl ?? job.hostedUrl ?? "";
          if (!title || isLikelyTestPosting(title) || !isSafeHttpUrl(applyUrl)) continue;

          const locPrimary = job.categories?.location ?? "";
          const allLocs = job.categories?.allLocations ?? [];
          if (!isIndiaEligible(locPrimary, allLocs, { title })) continue;

          const externalId = `${seed.token}:${job.id}`;
          const rawDesc = job.descriptionPlain || job.description;
          const fullPlain = stripHtmlToPlainText(rawDesc, 4000);
          const summaryPlain = stripHtmlToPlainText(rawDesc, 500);
          const passoutYears = extractPassoutYears(title, fullPlain);
          const combinedLoc = `${locPrimary} ${allLocs.join(" ")}`;
          const { city, state } = parseIndianLocation(combinedLoc);
          const workMode = inferWorkMode(
            combinedLoc,
            title,
            job.workplaceType ?? null
          );
          const field = inferFieldFromTitle(
            title,
            summaryPlain,
            job.categories?.department ?? job.categories?.team ?? null
          );
          const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);
          const postedAt =
            typeof job.createdAt === "number" && Number.isFinite(job.createdAt)
              ? new Date(job.createdAt).toISOString()
              : null;

          rawRecords.push({
            source_id: "lever",
            external_id: externalId,
            payload: { company: seed.companyName, id: job.id, text: title, categories: job.categories, workplaceType: job.workplaceType, createdAt: job.createdAt },
          });

          listings.push({
            source_id: "lever",
            external_id: externalId,
            title,
            company_name: seed.companyName,
            summary_plain: summaryPlain,
            apply_url: applyUrl,
            attribution_name: `${seed.companyName} Careers`,
            attribution_url: `https://jobs.lever.co/${seed.token}`,
            employment_type: inferEmploymentType(
              title,
              job.categories?.commitment ?? null,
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
            posted_at: postedAt,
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
        warnings.push(`lever:${seed.token} failed — ${msg}`);
      }
    }

    return {
      sourceId: "lever",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
