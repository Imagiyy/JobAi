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

interface PhenomSeed {
  host: string;
  lang: string;
  country: string;
  companyName: string;
  jobBaseUrl: string;
  attributionUrl: string;
  industry?: string;
  maxPages?: number;
  selectedCountry?: string;
  studentQueries?: string[];
}

interface PhenomJob {
  jobId?: string;
  reqId?: string;
  title?: string;
  city?: string;
  state?: string;
  country?: string;
  location?: string;
  cityStateCountry?: string;
  multi_location?: string[];
  category?: string;
  department?: string | null;
  type?: string;
  experience?: string;
  descriptionTeaser?: string;
  applyUrl?: string;
  postedDate?: string;
  dateCreated?: string;
  workLocation?: string | null;
}

interface PhenomResponse {
  refineSearch?: {
    totalHits?: number;
    data?: {
      jobs?: PhenomJob[];
    };
  };
}

function loadPhenomSeeds(): PhenomSeed[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    phenom?: PhenomSeed[];
  };
  return parsed.phenom ?? [];
}

export const phenomConnector: SourceConnector = {
  id: "phenom",

  async run(): Promise<ConnectorResult> {
    const seeds = loadPhenomSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      if (i > 0) await sleep(800);

      const endpoint = `https://${seed.host}/widgets`;
      const tenantSlug = seed.host.replace(/^careers\./, "").split(".")[0];
      const seenIds = new Set<string>();
      const collected: PhenomJob[] = [];
      const pageSize = 50;
      const maxPages = Math.min(seed.maxPages ?? 4, 10);
      const studentQueries = seed.studentQueries ?? ["intern", "trainee", "apprentice"];
      const selectedFields = seed.selectedCountry
        ? { country: [seed.selectedCountry] }
        : {};
      let seedFetched = 0;

      const fetchSlice = async (keywords: string, from: number, size: number) => {
        const data = await fetchJsonWithTimeout<PhenomResponse>(
          endpoint,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lang: seed.lang,
              deviceType: "desktop",
              country: seed.country,
              pageName: "search-results",
              ddoKey: "refineSearch",
              from,
              jobs: true,
              counts: true,
              size,
              keywords,
              global: true,
              siteType: "external",
              selected_fields: selectedFields,
            }),
          },
          12000,
          2
        );
        return {
          total: data.refineSearch?.totalHits ?? 0,
          jobs: Array.isArray(data.refineSearch?.data?.jobs)
            ? data.refineSearch!.data!.jobs!
            : [],
        };
      };

      // 1. Run targeted student/intern/trainee/apprentice sweeps first so they are never truncated.
      for (const kw of studentQueries) {
        await sleep(300);
        try {
          const { jobs } = await fetchSlice(kw, 0, pageSize);
          seedFetched += jobs.length;
          for (const job of jobs) {
            const id = String(job.jobId ?? job.reqId ?? "").trim();
            if (!id || seenIds.has(id)) continue;
            seenIds.add(id);
            collected.push(job);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`phenom:${tenantSlug} (${kw}) failed — ${msg}`);
        }
      }

      // 2. General India sweep.
      for (let page = 0; page < maxPages; page++) {
        await sleep(350);
        const from = page * pageSize;
        try {
          const { total, jobs } = await fetchSlice("", from, pageSize);
          seedFetched += jobs.length;
          for (const job of jobs) {
            const id = String(job.jobId ?? job.reqId ?? "").trim();
            if (!id || seenIds.has(id)) continue;
            seenIds.add(id);
            collected.push(job);
          }
          if (jobs.length < pageSize || from + jobs.length >= total) break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`phenom:${tenantSlug} (p${page}) failed — ${msg}`);
          break;
        }
      }

      fetchedCount += seedFetched;
      let seedKept = 0;

      for (const job of collected) {
        const title = (job.title ?? "").trim();
        const jobId = String(job.jobId ?? job.reqId ?? "").trim();
        if (!title || !jobId || isLikelyTestPosting(title)) continue;

        const locText = [
          job.cityStateCountry,
          job.location,
          job.city,
          job.state,
          job.country,
          ...(job.multi_location ?? []),
        ]
          .filter(Boolean)
          .join(", ");

        const isIndiaCountry = (job.country ?? "").toLowerCase() === "india";
        if (
          !isIndiaCountry &&
          !isIndiaEligible(locText, [], { title, strictIndiaOnly: true })
        ) {
          continue;
        }

        const applyUrl =
          job.applyUrl && isSafeHttpUrl(job.applyUrl)
            ? job.applyUrl
            : `${seed.jobBaseUrl.replace(/\/$/, "")}/${encodeURIComponent(jobId)}`;
        if (!isSafeHttpUrl(applyUrl)) continue;

        const { city, state } = parseIndianLocation(locText);
        const workMode = inferWorkMode(
          locText,
          title,
          job.workLocation ?? null
        );
        const teaserPlain = stripHtmlToPlainText(job.descriptionTeaser, 500);
        const summaryPlain =
          teaserPlain ||
          [
            `${seed.companyName} hiring ${title}`,
            job.cityStateCountry || job.location
              ? `in ${job.cityStateCountry || job.location}`
              : "in India",
            job.category ? `(${job.category})` : "",
            job.type ? `· ${job.type}` : "",
            `· Ref ${jobId}`,
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500);

        const rawField = job.category || job.department || null;
        const field = inferFieldFromTitle(title, summaryPlain, rawField);
        const expText = stripHtmlToPlainText(job.experience, 120);
        const postedRaw = job.postedDate || job.dateCreated || null;
        const postedAt = postedRaw
          ? (() => {
              const d = new Date(postedRaw);
              return Number.isNaN(d.getTime()) ? null : d.toISOString();
            })()
          : null;

        const externalId = `${tenantSlug}:${jobId}`;
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "phenom",
          external_id: externalId,
          payload: {
            company: seed.companyName,
            host: seed.host,
            jobId,
            title,
            location: job.location,
            country: job.country,
            category: job.category,
            type: job.type,
            postedDate: postedRaw,
          },
        });

        listings.push({
          source_id: "phenom",
          external_id: externalId,
          title,
          company_name: seed.companyName,
          summary_plain: summaryPlain,
          apply_url: applyUrl,
          attribution_name: `${seed.companyName} Careers`,
          attribution_url: seed.attributionUrl,
          employment_type: inferEmploymentType(title, job.type ?? null, `${summaryPlain} ${expText}`),
          work_mode: workMode,
          field,
          industry: seed.industry ?? null,
          experience_level: inferExperienceLevel(title, `${summaryPlain} ${expText}`),
          education_level: "any",
          passout_years: extractPassoutYears(title, summaryPlain),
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
        seedKept++;
      }

      console.log(`  [phenom] ${seed.companyName}: fetched=${seedFetched}, kept=${seedKept}`);
    }

    return {
      sourceId: "phenom",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
