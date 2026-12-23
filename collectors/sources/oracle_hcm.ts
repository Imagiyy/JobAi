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

interface OracleHcmSeed {
  host: string;
  siteNumber: string;
  companyName: string;
  careerJobBaseUrl: string;
  attributionUrl: string;
  industry?: string;
  maxPages?: number;
}

interface OracleHcmReq {
  Id?: string | number;
  Title?: string;
  PostedDate?: string | null;
  PostingEndDate?: string | null;
  PrimaryLocation?: string | null;
  PrimaryLocationCountry?: string | null;
  WorkplaceType?: string | null;
  WorkplaceTypeCode?: string | null;
  JobFamily?: string | null;
  JobFunction?: string | null;
  Department?: string | null;
  ShortDescriptionStr?: string | null;
  ExternalQualificationsStr?: string | null;
  ExternalResponsibilitiesStr?: string | null;
  secondaryLocations?: Array<{ Name?: string; CountryCode?: string }>;
}

interface OracleHcmResponse {
  items?: Array<{
    TotalJobsCount?: number;
    requisitionList?: OracleHcmReq[];
  }>;
}

function loadOracleHcmSeeds(): OracleHcmSeed[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    oracle_hcm?: OracleHcmSeed[];
  };
  return parsed.oracle_hcm ?? [];
}

function formatDeadline(raw?: string | null): string | null {
  if (!raw) return null;
  const datePart = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;
  return datePart;
}

export const oracleHcmConnector: SourceConnector = {
  id: "oracle_hcm",

  async run(): Promise<ConnectorResult> {
    const seeds = loadOracleHcmSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;
    const pageSize = 25;

    const processSeed = async (seed: OracleHcmSeed) => {
      const tenantSlug = seed.host.replace(/^https?:\/\//, "").split(".")[0];
      const baseHost = seed.host.startsWith("http") ? seed.host : `https://${seed.host}`;
      const seenIds = new Set<string>();
      const collected: OracleHcmReq[] = [];
      const maxPages = Math.min(seed.maxPages ?? 8, 20);
      let seedFetched = 0;

      // 1. Targeted intern/graduate/trainee sweeps first so student roles are always collected.
      for (const kw of ["intern", "trainee", "graduate"]) {
        await sleep(200);
        const url =
          `${baseHost}/hcmRestApi/resources/latest/recruitingCEJobRequisitions` +
          `?onlyData=true&expand=requisitionList.secondaryLocations` +
          `&finder=findReqs;siteNumber=${encodeURIComponent(seed.siteNumber)},location=India,keyword=${encodeURIComponent(kw)},limit=${pageSize},offset=0`;
        try {
          const data = await fetchJsonWithTimeout<OracleHcmResponse>(url, {}, 10000, 1);
          const list = data.items?.[0]?.requisitionList ?? [];
          seedFetched += list.length;
          for (const req of list) {
            const id = String(req.Id ?? "");
            if (!id || seenIds.has(id)) continue;
            seenIds.add(id);
            collected.push(req);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`oracle_hcm:${tenantSlug} (${kw}) failed — ${msg}`);
        }
      }

      // 2. General India sweep paginated at 25/page.
      for (let page = 0; page < maxPages; page++) {
        await sleep(200);
        const offset = page * pageSize;
        const url =
          `${baseHost}/hcmRestApi/resources/latest/recruitingCEJobRequisitions` +
          `?onlyData=true&expand=requisitionList.secondaryLocations` +
          `&finder=findReqs;siteNumber=${encodeURIComponent(seed.siteNumber)},location=India,limit=${pageSize},offset=${offset}`;
        try {
          const data = await fetchJsonWithTimeout<OracleHcmResponse>(url, {}, 10000, 1);
          const item = data.items?.[0];
          const list = item?.requisitionList ?? [];
          const total = item?.TotalJobsCount ?? 0;
          seedFetched += list.length;

          for (const req of list) {
            const id = String(req.Id ?? "");
            if (!id || seenIds.has(id)) continue;
            seenIds.add(id);
            collected.push(req);
          }

          if (list.length < pageSize || offset + list.length >= total) break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`oracle_hcm:${tenantSlug} (p${page}) failed — ${msg}`);
          break;
        }
      }

      fetchedCount += seedFetched;
      let seedKept = 0;

      for (const req of collected) {
        const title = (req.Title ?? "").trim();
        const reqId = String(req.Id ?? "").trim();
        if (!title || !reqId || isLikelyTestPosting(title)) continue;

        const secLocs = (req.secondaryLocations ?? [])
          .map((s) => s.Name ?? "")
          .filter(Boolean);
        const primaryLoc = (req.PrimaryLocation ?? "").trim();
        const isIndiaCountry = (req.PrimaryLocationCountry ?? "").toUpperCase() === "IN";
        if (
          !isIndiaCountry &&
          !isIndiaEligible(primaryLoc, secLocs, { title, strictIndiaOnly: true })
        ) {
          continue;
        }

        const applyUrl = `${seed.careerJobBaseUrl.replace(/\/$/, "")}/${encodeURIComponent(reqId)}`;
        if (!isSafeHttpUrl(applyUrl)) continue;

        const combinedLoc = [primaryLoc, ...secLocs].filter(Boolean).join(", ");
        const { city, state } = parseIndianLocation(combinedLoc);
        const workMode = inferWorkMode(
          combinedLoc,
          title,
          req.WorkplaceType || req.WorkplaceTypeCode || null
        );
        const fullTextRaw = [
          req.ShortDescriptionStr ?? "",
          req.ExternalResponsibilitiesStr ?? "",
          req.ExternalQualificationsStr ?? "",
        ].join(" ");
        const fullPlain = stripHtmlToPlainText(fullTextRaw, 4000);
        const summaryPlain =
          stripHtmlToPlainText(fullTextRaw, 500) ||
          [
            `${seed.companyName} hiring ${title}`,
            primaryLoc ? `in ${primaryLoc}` : "in India",
            req.JobFamily ? `(${req.JobFamily})` : "",
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500);

        const rawField = req.JobFamily ?? req.Department ?? req.JobFunction ?? null;
        const field = inferFieldFromTitle(title, summaryPlain, rawField);
        const postedAt = req.PostedDate
          ? (() => {
              const d = new Date(req.PostedDate);
              return Number.isNaN(d.getTime()) ? null : d.toISOString();
            })()
          : null;
        const deadline = formatDeadline(req.PostingEndDate);
        const externalId = `${tenantSlug}:${reqId}`;
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "oracle_hcm",
          external_id: externalId,
          payload: { company: seed.companyName, host: baseHost, req },
        });

        listings.push({
          source_id: "oracle_hcm",
          external_id: externalId,
          title,
          company_name: seed.companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: `${seed.companyName} Careers`,
          attribution_url: seed.attributionUrl,
          employment_type: inferEmploymentType(title, null, summaryPlain),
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
          deadline,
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
        seedKept++;
      }
      console.log(`  [oracle_hcm] ${seed.companyName}: fetched=${seedFetched}, kept=${seedKept}`);
    };

    // Process up to 3 distinct Oracle Cloud tenant hosts concurrently.
    for (let i = 0; i < seeds.length; i += 3) {
      await Promise.all(seeds.slice(i, i + 3).map((s) => processSeed(s)));
    }

    return {
      sourceId: "oracle_hcm",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
