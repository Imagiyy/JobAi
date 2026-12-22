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
  parseSalaryText,
  sleep,
  stripHtmlToPlainText,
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

interface SrDetailResponse {
  jobAd?: {
    sections?: {
      jobDescription?: { text?: string };
      qualifications?: { text?: string };
    };
  };
  compensation?: {
    min?: number | null;
    max?: number | null;
    currency?: string | null;
    period?: string | null;
  };
}

const SR_STUDENT_RE =
  /\b(intern|internship|co-?op|apprentice|trainee|graduate|fresher|entry[\s-]?level|campus|student)\b/i;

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
      let detailFetchesUsed = 0;
      const MAX_DETAIL_PER_COMPANY = 15;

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

            const expLevel = mapSrExperience(job.experienceLevel?.id, title);
            const cleanLocLabel =
              job.location?.fullLocation?.replace(/,\s*,\s*/g, ", ").trim() ||
              [city, state, "India"].filter(Boolean).join(", ");
            let summaryBits = [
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
            let fullPlain = summaryBits;
            let payMin: number | null = null;
            let payMax: number | null = null;
            let payPeriod: NormalizedListing["pay_period"] = null;
            let currency = "INR";

            // Selectively fetch job details for intern/fresher/entry-level roles to enrich summaries, batch years & pay.
            if (
              detailFetchesUsed < MAX_DETAIL_PER_COMPANY &&
              (SR_STUDENT_RE.test(title) ||
                expLevel === "student" ||
                expLevel === "fresher")
            ) {
              detailFetchesUsed++;
              try {
                await sleep(250);
                const detUrl = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(seed.token)}/postings/${encodeURIComponent(job.id)}`;
                const det = await fetchJsonWithTimeout<SrDetailResponse>(
                  detUrl,
                  {},
                  10000,
                  1
                );
                const combinedHtml = [
                  det.jobAd?.sections?.jobDescription?.text ?? "",
                  det.jobAd?.sections?.qualifications?.text ?? "",
                ].join(" ");
                if (combinedHtml.trim()) {
                  fullPlain = stripHtmlToPlainText(combinedHtml, 4000);
                  summaryBits = stripHtmlToPlainText(combinedHtml, 500);
                }
                if (det.compensation?.min || det.compensation?.max) {
                  payMin = det.compensation.min ?? null;
                  payMax = det.compensation.max ?? null;
                  currency = det.compensation.currency?.trim() || "INR";
                  const p = (det.compensation.period ?? "").toLowerCase();
                  payPeriod = p.includes("month")
                    ? "monthly"
                    : p.includes("hour")
                      ? "hourly"
                      : "annual";
                } else {
                  const inferredPay = parseSalaryText(fullPlain.match(/(?:stipend|salary|ctc)[^.]{0,60}/i)?.[0]);
                  if (inferredPay.pay_min !== null) {
                    payMin = inferredPay.pay_min;
                    payMax = inferredPay.pay_max;
                    payPeriod = inferredPay.pay_period;
                    currency = inferredPay.currency;
                  }
                }
              } catch {
                // Keep list-level metadata on transient detail fetch error.
              }
            }

            const roleField = inferFieldFromTitle(title, summaryBits, rawField);
            const externalId = `${seed.token}:${job.id}`;
            const { scamFlag, scamReason } = checkScamFlags(title, summaryBits, false);

            rawRecords.push({
              source_id: "smartrecruiters",
              external_id: externalId,
              payload: { company: seed.companyName, id: job.id, name: title, location: job.location, department: job.department, experienceLevel: job.experienceLevel, releasedDate: job.releasedDate },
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
              experience_level: expLevel,
              education_level: "any",
              passout_years: extractPassoutYears(title, fullPlain),
              city,
              state,
              country_code: "IN",
              currency,
              pay_min: payMin,
              pay_max: payMax,
              pay_period: payPeriod,
              is_unpaid: inferIsUnpaid(`${title} ${summaryBits}`),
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
