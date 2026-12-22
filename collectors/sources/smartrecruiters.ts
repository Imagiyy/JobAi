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
  isLikelyTestPosting,
  parseIndianLocation,
  sleep,
} from "../normalize";
import type {
  ConnectorResult,
  ExperienceLevel,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
  WorkMode,
} from "../types";

interface SeedCompany {
  token: string;
  companyName: string;
  industry?: string;
  maxPages?: number;
}

interface SrPosting {
  id: string;
  name?: string;
  refNumber?: string;
  releasedDate?: string;
  location?: {
    city?: string;
    region?: string;
    country?: string;
    remote?: boolean;
    hybrid?: boolean;
    fullLocation?: string;
  };
  industry?: { label?: string };
  department?: { label?: string };
  function?: { label?: string };
  typeOfEmployment?: { label?: string };
  experienceLevel?: { id?: string; label?: string };
}

interface SrResponse {
  totalFound?: number;
  content?: SrPosting[];
}

function mapSrExperience(levelId?: string, title = ""): ExperienceLevel {
  const id = (levelId ?? "").toLowerCase();
  if (id === "internship" || id === "student") return "student";
  if (id === "entry_level") return "fresher";
  if (id === "associate") return "junior";
  if (id === "mid_senior_level") return "mid";
  if (id === "director" || id === "executive") return "senior";
  return inferExperienceLevel(title, "");
}

function loadSrSeeds(): SeedCompany[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    smartrecruiters?: SeedCompany[];
  };
  return parsed.smartrecruiters ?? [];
}

export const smartRecruitersConnector: SourceConnector = {
  id: "smartrecruiters",

  async run(): Promise<ConnectorResult> {
    const seeds = loadSrSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(600);

      const pageLimit = Math.min(seed.maxPages ?? 4, 10);
      const pageSize = 100;

      for (let page = 0; page < pageLimit; page++) {
        if (page > 0) await sleep(500);
        const offset = page * pageSize;
        const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(seed.token)}/postings?limit=${pageSize}&offset=${offset}&country=in`;

        try {
          const data = await fetchJsonWithTimeout<SrResponse>(url);
          const jobs = Array.isArray(data.content) ? data.content : [];
          fetchedCount += jobs.length;

          for (const job of jobs) {
            const title = (job.name ?? "").trim();
            if (!title || !job.id || isLikelyTestPosting(title)) continue;

            const applyUrl = `https://jobs.smartrecruiters.com/${encodeURIComponent(seed.token)}/${encodeURIComponent(job.id)}`;
            const fullLoc = [
              job.location?.city,
              job.location?.region,
              job.location?.fullLocation,
              "India",
            ]
              .filter(Boolean)
              .join(", ");
            const parsed = parseIndianLocation(fullLoc);
            const rawCity = job.location?.city?.trim() || null;
            const city =
              parsed.city ??
              (rawCity
                ? rawCity.replace(/\b\w/g, (c) => c.toUpperCase())
                : null);
            const state = parsed.state;

            const workMode: WorkMode = job.location?.hybrid
              ? "hybrid"
              : job.location?.remote
                ? "remote"
                : "onsite";

            const rawField =
              job.department?.label ??
              (job.function?.label && job.function.label !== "Other"
                ? job.function.label
                : null);
            const industry = seed.industry ?? job.industry?.label ?? null;
            const rawType = job.typeOfEmployment?.label ?? null;

            const cleanLocLabel =
              job.location?.fullLocation?.replace(/,\s*,\s*/g, ", ").trim() ||
              [city, state, "India"].filter(Boolean).join(", ");
            const summaryBits = [
              `${seed.companyName} hiring ${title}`,
              cleanLocLabel ? `in ${cleanLocLabel}` : "in India",
              rawField ? `(${rawField})` : "",
              rawType ? `· ${rawType}` : "",
              job.experienceLevel?.label ? `· ${job.experienceLevel.label}` : "",
              job.refNumber ? `· Ref ${job.refNumber}` : "",
            ]
              .filter(Boolean)
              .join(" ")
              .slice(0, 500);

            const roleField = inferFieldFromTitle(title, summaryBits, rawField);
            const externalId = `${seed.token}:${job.id}`;
            const { scamFlag, scamReason } = checkScamFlags(title, summaryBits, false);

            rawRecords.push({
              source_id: "smartrecruiters",
              external_id: externalId,
              payload: { company: seed.companyName, job },
            });

            listings.push({
              source_id: "smartrecruiters",
              external_id: externalId,
              title,
              company_name: seed.companyName,
              summary_plain: summaryBits,
              apply_url: applyUrl,
              attribution_name: `${seed.companyName} Careers`,
              attribution_url: `https://careers.smartrecruiters.com/${encodeURIComponent(seed.token)}`,
              employment_type: inferEmploymentType(title, rawType, summaryBits),
              work_mode: workMode,
              field: roleField,
              industry,
              experience_level: mapSrExperience(job.experienceLevel?.id, title),
              education_level: "any",
              passout_years: extractPassoutYears(title, summaryBits),
              city,
              state,
              country_code: "IN",
              currency: "INR",
              pay_min: null,
              pay_max: null,
              pay_period: null,
              is_unpaid: inferIsUnpaid(summaryBits),
              is_gov_psu: false,
              gov_meta: null,
              deadline: null,
              posted_at: job.releasedDate ?? null,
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

          if (jobs.length < pageSize) break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`smartrecruiters:${seed.token} p${page} failed — ${msg}`);
          break;
        }
      }
    }

    return {
      sourceId: "smartrecruiters",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
