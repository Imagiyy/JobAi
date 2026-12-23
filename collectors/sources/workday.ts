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
  parseRelativeWorkdayDate,
  sleep,
  stripHtmlToPlainText,
} from "../normalize";
import type {
  ConnectorResult,
  NormalizedListing,
  RawJobRecord,
  SourceConnector,
} from "../types";

interface WorkdaySeed {
  host: string;
  tenant: string;
  site: string;
  companyName: string;
  industry?: string;
  maxPages?: number;
  /** Optional extra query (e.g., "India intern") to surface student/fresher roles on large boards. */
  fetchInternQuery?: boolean;
}

interface WorkdayPosting {
  title?: string;
  externalPath?: string;
  locationsText?: string;
  postedOn?: string;
  bulletFields?: string[];
}

interface WorkdayFacetValue {
  descriptor?: string;
  id?: string;
  count?: number;
}

interface WorkdayFacet {
  facetParameter?: string;
  descriptor?: string;
  values?: WorkdayFacetValue[];
}

interface WorkdayListResponse {
  total?: number;
  jobPostings?: WorkdayPosting[];
  facets?: WorkdayFacet[];
}

interface WorkdayDetailResponse {
  jobPostingInfo?: {
    title?: string;
    location?: string;
    additionalLocations?: string[];
    startDate?: string;
    timeType?: string;
    remoteType?: string;
    externalUrl?: string;
    jobDescription?: string;
  };
}

const STUDENT_PRIORITY_RE =
  /\b(intern|internship|co-?op|apprentice|graduate(\s+engineer|\s+trainee)?|new\s+(college\s+)?grad|university\s+grad|entry[\s-]?level|fresher|trainee|early\s+career|campus|student|junior|0[\s-]*[-–to]+[\s-]*[12]\s*(?:yrs?|years?))\b/i;

const STUDENT_FACET_VALUE_RE =
  /\b(intern|internship|co-?op|apprentice|trainee|student|univ(?:ersity)?\s+employ|campus|early\s+career|graduate)\b/i;

function loadWorkdaySeeds(): WorkdaySeed[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    workday?: WorkdaySeed[];
  };
  return parsed.workday ?? [];
}

function extractLocationFromExternalPath(externalPath?: string): string {
  if (!externalPath) return "";
  // Typical format: /job/India-Bengaluru/Job-Title_JR12345
  const m = externalPath.match(/^\/job\/([^/]+)\//);
  return m ? decodeURIComponent(m[1]).replace(/[-_]+/g, " ") : "";
}

export const workdayConnector: SourceConnector = {
  id: "workday",

  async run(): Promise<ConnectorResult> {
    const seeds = loadWorkdaySeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(1000);

      const listEndpoint = `https://${seed.host}/wday/cxs/${encodeURIComponent(seed.tenant)}/${encodeURIComponent(seed.site)}/jobs`;
      const baseCareerUrl = `https://${seed.host}/${seed.site}`;
      const pageLimit = Math.min(seed.maxPages ?? 4, 10);
      const pageSize = 20;
      const seenPaths = new Set<string>();
      const collectedForCompany: WorkdayPosting[] = [];

      const queries = seed.fetchInternQuery ? ["India intern", "India"] : ["India"];
      const studentFacetRequests: Array<{ param: string; valueId: string; label: string }> = [];
      let facetsInspected = false;

      for (const searchText of queries) {
        const qMaxPages = searchText === "India intern" ? 2 : pageLimit;

        for (let page = 0; page < qMaxPages; page++) {
          if (page > 0) await sleep(600);

          try {
            const data = await fetchJsonWithTimeout<WorkdayListResponse>(
              listEndpoint,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  limit: pageSize,
                  offset: page * pageSize,
                  searchText,
                }),
              },
              15000,
              2
            );

            // Inspect workerSubType / jobFamilyGroup facets on page 0 to catch hidden intern/apprentice/trainee roles.
            if (!facetsInspected && page === 0 && Array.isArray(data.facets)) {
              facetsInspected = true;
              for (const facet of data.facets) {
                const param = facet.facetParameter ?? "";
                if (param !== "workerSubType" && param !== "jobFamilyGroup") continue;
                for (const val of facet.values ?? []) {
                  if (
                    val.id &&
                    val.descriptor &&
                    STUDENT_FACET_VALUE_RE.test(val.descriptor) &&
                    studentFacetRequests.length < 4
                  ) {
                    studentFacetRequests.push({
                      param,
                      valueId: val.id,
                      label: val.descriptor,
                    });
                  }
                }
              }
            }

            const jobs = Array.isArray(data.jobPostings) ? data.jobPostings : [];
            fetchedCount += jobs.length;

            for (const job of jobs) {
              const extPath = job.externalPath ?? "";
              if (!extPath || seenPaths.has(extPath)) continue;
              seenPaths.add(extPath);
              collectedForCompany.push(job);
            }

            if (jobs.length < pageSize) break;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            warnings.push(
              `workday:${seed.tenant} (${searchText} p${page}) failed — ${msg}`
            );
            break;
          }
        }
      }

      // Targeted facet fetch catches interns/apprentices/trainees sitting beyond pageLimit.
      for (const reqFacet of studentFacetRequests) {
        await sleep(500);
        try {
          const data = await fetchJsonWithTimeout<WorkdayListResponse>(
            listEndpoint,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                limit: pageSize,
                offset: 0,
                searchText: "India",
                appliedFacets: { [reqFacet.param]: [reqFacet.valueId] },
              }),
            },
            15000,
            2
          );
          const jobs = Array.isArray(data.jobPostings) ? data.jobPostings : [];
          fetchedCount += jobs.length;
          for (const job of jobs) {
            const extPath = job.externalPath ?? "";
            if (!extPath || seenPaths.has(extPath)) continue;
            seenPaths.add(extPath);
            collectedForCompany.push(job);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(
            `workday:${seed.tenant} (facet:${reqFacet.label}) failed — ${msg}`
          );
        }
      }

      let detailFetchesUsed = 0;
      const MAX_DETAIL_PER_COMPANY = 25;
      let companyKept = 0;

      for (const job of collectedForCompany) {
        const title = (job.title ?? "").trim();
        const extPath = job.externalPath ?? "";
        if (!title || !extPath || isLikelyTestPosting(title)) continue;

        const locText = (job.locationsText ?? "").trim();
        const slugLoc = extractLocationFromExternalPath(extPath);
        const isMultiLoc = /^\d+\s+locations?$/i.test(locText);
        const candidateLoc = isMultiLoc ? `${slugLoc} ${locText}` : `${locText} ${slugLoc}`;

        // Strict India check rejects USA/Indiana/Taiwan/Singapore leaks.
        if (!isIndiaEligible(candidateLoc, [], { title, strictIndiaOnly: true })) {
          continue;
        }

        let summaryPlain = "";
        let fullPlain = "";
        let rawType: string | null = null;
        let workplaceHint: string | null = null;
        let postedAt = parseRelativeWorkdayDate(job.postedOn);
        let finalLocText = isMultiLoc ? slugLoc : locText;
        let applyUrl = `${baseCareerUrl}${extPath}`;

        // Fetch full detail ONLY for student/intern/fresher roles (capped) to enrich summaries & passout years.
        if (
          STUDENT_PRIORITY_RE.test(title) &&
          detailFetchesUsed < MAX_DETAIL_PER_COMPANY
        ) {
          detailFetchesUsed++;
          try {
            await sleep(400);
            const detailUrl = `https://${seed.host}/wday/cxs/${encodeURIComponent(seed.tenant)}/${encodeURIComponent(seed.site)}${extPath}`;
            const det = await fetchJsonWithTimeout<WorkdayDetailResponse>(
              detailUrl,
              {},
              10000,
              2
            );
            const info = det.jobPostingInfo;
            if (info) {
              if (info.externalUrl && isSafeHttpUrl(info.externalUrl)) {
                applyUrl = info.externalUrl;
              }
              if (info.startDate) {
                const parsedDate = new Date(info.startDate);
                if (!Number.isNaN(parsedDate.getTime())) {
                  postedAt = parsedDate.toISOString();
                }
              }
              if (info.timeType) rawType = info.timeType;
              if (info.remoteType) workplaceHint = info.remoteType;
              if (info.location) {
                finalLocText = [info.location, ...(info.additionalLocations ?? [])]
                  .filter(Boolean)
                  .join(", ");
              }
              fullPlain = stripHtmlToPlainText(info.jobDescription, 4000);
              summaryPlain = stripHtmlToPlainText(info.jobDescription, 500);
            }
          } catch {
            // Fall back smoothly to list metadata if detail endpoint fails.
          }
        }

        if (!isSafeHttpUrl(applyUrl)) continue;

        const { city, state } = parseIndianLocation(finalLocText);
        const workMode = inferWorkMode(finalLocText, title, workplaceHint);
        const refId = job.bulletFields?.[0] ?? "";
        if (!summaryPlain) {
          summaryPlain = [
            `${seed.companyName} hiring ${title}`,
            finalLocText ? `in ${finalLocText}` : "in India",
            job.postedOn ? `· ${job.postedOn}` : "",
            refId ? `· Ref ${refId}` : "",
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500);
        }

        const field = inferFieldFromTitle(title, summaryPlain, null);
        const externalId = `${seed.tenant}:${refId || extPath.slice(-120)}`;
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "workday",
          external_id: externalId,
          payload: { company: seed.companyName, host: seed.host, site: seed.site, job },
        });

        listings.push({
          source_id: "workday",
          external_id: externalId,
          title,
          company_name: seed.companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: `${seed.companyName} Careers`,
          attribution_url: baseCareerUrl,
          employment_type: inferEmploymentType(title, rawType, summaryPlain),
          work_mode: workMode,
          field,
          industry: seed.industry ?? null,
          experience_level: inferExperienceLevel(title, summaryPlain),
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
            seed.companyName,
            title,
            city ?? (workMode === "remote" ? "remote" : "india")
          ),
          listing_origin: "feed",
        });
        companyKept++;
      }
      console.log(`  [workday] ${seed.companyName}: kept=${companyKept}, facets=${studentFacetRequests.length}, details=${detailFetchesUsed}`);
    }

    return {
      sourceId: "workday",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
