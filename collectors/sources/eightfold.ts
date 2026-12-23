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

interface EightfoldSeed {
  host: string;
  domain: string;
  companyName: string;
  industry?: string;
  maxPages?: number;
  /** Optional targeted student/fresher queries run before the general sweep. */
  studentQueries?: string[];
  /** Optional per-page delay override for stricter rate-limited tenants (e.g. Qualcomm). */
  pageDelayMs?: number;
}

interface EightfoldPosition {
  id?: string | number;
  displayJobId?: string;
  atsJobId?: string;
  name?: string;
  locations?: string[];
  standardizedLocations?: string[];
  postedTs?: number;
  creationTs?: number;
  department?: string;
  workLocationOption?: string | null;
  positionUrl?: string;
  canonicalPositionUrl?: string;
  jobDescription?: string;
}

interface EightfoldResponse {
  data?: {
    count?: number;
    positions?: EightfoldPosition[];
  };
  count?: number;
  positions?: EightfoldPosition[];
}

function loadEightfoldSeeds(): EightfoldSeed[] {
  const seedPath = path.resolve(process.cwd(), "collectors/seeds/companies.json");
  const parsed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
    eightfold?: EightfoldSeed[];
  };
  return parsed.eightfold ?? [];
}

function normalizeLocationHint(pos: EightfoldPosition): string {
  const std = Array.isArray(pos.standardizedLocations)
    ? pos.standardizedLocations.join(", ")
    : "";
  const raw = Array.isArray(pos.locations) ? pos.locations.join(", ") : "";
  // Expand ", IN" to ", India" so strict India checks recognize standardized codes.
  return `${raw} ${std}`
    .replace(/,\s*IN\b/g, ", India")
    .trim();
}

export const eightfoldConnector: SourceConnector = {
  id: "eightfold",

  async run(): Promise<ConnectorResult> {
    const seeds = loadEightfoldSeeds();
    const listings: NormalizedListing[] = [];
    const rawRecords: RawJobRecord[] = [];
    const warnings: string[] = [];
    let fetchedCount = 0;

    const processSeed = async (seed: EightfoldSeed) => {
      const seenIds = new Set<string>();
      const collected: EightfoldPosition[] = [];
      const studentQueries = seed.studentQueries ?? ["intern", "trainee", "apprentice"];
      const maxPages = Math.min(seed.maxPages ?? 12, 20);
      const delayMs = seed.pageDelayMs ?? 400;
      let seedFetched = 0;

      // 1. Run targeted student/intern/trainee/apprentice sweeps first so they are never truncated.
      for (const query of studentQueries) {
        await sleep(delayMs);
        const url = `https://${seed.host}/api/pcsx/search?domain=${encodeURIComponent(seed.domain)}&query=${encodeURIComponent(query)}&location=India&start=0`;
        try {
          const data = await fetchJsonWithTimeout<EightfoldResponse>(url, {}, 9000, 2);
          const positions = data.data?.positions ?? data.positions ?? [];
          seedFetched += positions.length;
          for (const pos of positions) {
            const key = String(pos.id ?? pos.atsJobId ?? pos.positionUrl ?? "");
            if (!key || seenIds.has(key)) continue;
            seenIds.add(key);
            collected.push(pos);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`eightfold:${seed.domain} (${query}) failed — ${msg}`);
        }
      }

      // 2. General India sweep paginated at the API's 10-row page size.
      for (let page = 0; page < maxPages; page++) {
        await sleep(delayMs);
        const start = page * 10;
        const url = `https://${seed.host}/api/pcsx/search?domain=${encodeURIComponent(seed.domain)}&location=India&start=${start}`;
        try {
          const data = await fetchJsonWithTimeout<EightfoldResponse>(url, {}, 9000, 2);
          const positions = data.data?.positions ?? data.positions ?? [];
          const total = data.data?.count ?? data.count ?? 0;
          seedFetched += positions.length;

          for (const pos of positions) {
            const key = String(pos.id ?? pos.atsJobId ?? pos.positionUrl ?? "");
            if (!key || seenIds.has(key)) continue;
            seenIds.add(key);
            collected.push(pos);
          }

          if (positions.length === 0 || start + positions.length >= total) break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`eightfold:${seed.domain} (p${page}) failed — ${msg}`);
          break;
        }
      }

      fetchedCount += seedFetched;
      const baseCareerUrl = `https://${seed.host}/careers`;
      let seedKept = 0;

      for (const pos of collected) {
        const title = (pos.name ?? "").trim();
        if (!title || isLikelyTestPosting(title)) continue;

        const locHint = normalizeLocationHint(pos);
        if (!isIndiaEligible(locHint, [], { title, strictIndiaOnly: true })) continue;

        const rawApply = pos.canonicalPositionUrl
          ? pos.canonicalPositionUrl
          : pos.positionUrl
            ? pos.positionUrl.startsWith("http")
              ? pos.positionUrl
              : `https://${seed.host}${pos.positionUrl}`
            : "";
        if (!isSafeHttpUrl(rawApply)) continue;

        const { city, state } = parseIndianLocation(locHint);
        const workMode = inferWorkMode(
          locHint,
          title,
          pos.workLocationOption ?? null
        );
        const deptClean =
          pos.department && pos.department.trim().length > 2
            ? pos.department.trim()
            : null;
        const refId = pos.displayJobId ?? pos.atsJobId ?? String(pos.id ?? "");

        const descPlain = pos.jobDescription
          ? stripHtmlToPlainText(pos.jobDescription, 500)
          : "";
        const summaryPlain =
          descPlain ||
          [
            `${seed.companyName} hiring ${title}`,
            locHint ? `in ${pos.locations?.join(", ") || locHint}` : "in India",
            deptClean ? `(${deptClean})` : "",
            refId ? `· Ref ${refId}` : "",
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500);

        const field = inferFieldFromTitle(title, summaryPlain, deptClean);
        const tsSec = pos.postedTs ?? pos.creationTs;
        const postedAt =
          typeof tsSec === "number" && Number.isFinite(tsSec) && tsSec > 0
            ? new Date(tsSec * 1000).toISOString()
            : null;
        const externalId = `${seed.domain}:${pos.id ?? pos.atsJobId ?? refId}`.slice(0, 200);
        const { scamFlag, scamReason } = checkScamFlags(title, summaryPlain, false);

        rawRecords.push({
          source_id: "eightfold",
          external_id: externalId,
          payload: { company: seed.companyName, host: seed.host, position: pos },
        });

        listings.push({
          source_id: "eightfold",
          external_id: externalId,
          title,
          company_name: seed.companyName,
          summary_plain: summaryPlain,
          apply_url: rawApply,
          attribution_name: `${seed.companyName} Careers`,
          attribution_url: baseCareerUrl,
          employment_type: inferEmploymentType(title, null, summaryPlain),
          work_mode: workMode,
          field,
          industry: seed.industry ?? null,
          experience_level: inferExperienceLevel(title, summaryPlain),
          education_level: "any",
          passout_years: extractPassoutYears(
            title,
            pos.jobDescription ? stripHtmlToPlainText(pos.jobDescription, 4000) : summaryPlain
          ),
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
      console.log(`  [eightfold] ${seed.companyName}: fetched=${seedFetched}, kept=${seedKept}`);
    };

    // Process up to 3 distinct company hosts concurrently while keeping per-host pacing polite.
    for (let i = 0; i < seeds.length; i += 3) {
      await Promise.all(seeds.slice(i, i + 3).map((s) => processSeed(s)));
    }

    return {
      sourceId: "eightfold",
      fetchedCount,
      listings,
      rawRecords,
      warnings,
    };
  },
};
