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

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  offices?: Array<{ name?: string }>;
  departments?: Array<{ name?: string }>;
  content?: string;
  updated_at?: string;
  first_published?: string;
}

interface GreenhouseResponse {
  jobs?: GreenhouseJob[];
}

function loadGreenhouseSeeds(): SeedCompany[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    greenhouse?: SeedCompany[];
  };
  return parsed.greenhouse ?? [];
}

export const greenhouseConnector: SourceConnector = {
  id: "greenhouse",

  async run(): Promise<ConnectorResult> {
    const seeds = loadGreenhouseSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(450);

      const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(seed.token)}/jobs?content=true`;

      try {
        const data = await fetchJsonWithTimeout<GreenhouseResponse>(url);
        const jobs = Array.isArray(data.jobs) ? data.jobs : [];
        fetchedCount += jobs.length;

        for (const job of jobs) {
          const title = (job.title ?? "").trim();
          if (!title || isLikelyTestPosting(title)) continue;
          if (!isSafeHttpUrl(job.absolute_url)) continue;

          const locationName = job.location?.name ?? "";
          const officeNames = (job.offices ?? [])
            .map((o) => o.name ?? "")
            .filter(Boolean);
          if (!isIndiaEligible(locationName, officeNames, { title })) continue;

          const combinedLoc = [locationName, ...officeNames].filter(Boolean).join(", ");
          const externalId = `${seed.token}:${job.id}`;
          const fullPlain = stripHtmlToPlainText(job.content, 4000);
          const summaryPlain = stripHtmlToPlainText(job.content, 500);
          const { city, state } = parseIndianLocation(combinedLoc);
          const workMode = inferWorkMode(combinedLoc, title);
          const deptName = inferFieldFromTitle(
            title,
            summaryPlain,
            job.departments?.[0]?.name ?? null
          );
          const passoutYears = extractPassoutYears(title, fullPlain);
          const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

          rawRecords.push({
            source_id: "greenhouse",
            external_id: externalId,
            payload: { company: seed.companyName, id: job.id, title, location: job.location, offices: job.offices, updated_at: job.updated_at },
          });

          listings.push({
            source_id: "greenhouse",
            external_id: externalId,
            title,
            company_name: seed.companyName,
            summary_plain: summaryPlain,
            apply_url: job.absolute_url,
            attribution_name: `${seed.companyName} Careers`,
            attribution_url: `https://boards.greenhouse.io/${seed.token}`,
            employment_type: inferEmploymentType(title, null, summaryPlain),
            work_mode: workMode,
            field: deptName,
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
            posted_at: job.first_published ?? job.updated_at ?? null,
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
        warnings.push(`greenhouse:${seed.token} failed — ${msg}`);
      }
    }

    return {
      sourceId: "greenhouse",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
