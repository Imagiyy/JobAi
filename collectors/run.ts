import { syncConnectorResultToSupabase } from "./dbSync";
import { loadEnvLocalIfPresent } from "./env";
import { amazonJobsConnector } from "./sources/amazon_jobs";
import { ashbyConnector } from "./sources/ashby";
import { eightfoldConnector } from "./sources/eightfold";
import { greenhouseConnector } from "./sources/greenhouse";
import { himalayasConnector } from "./sources/himalayas";
import { jobicyConnector } from "./sources/jobicy";
import { joobleConnector } from "./sources/jooble";
import { leverConnector } from "./sources/lever";
import { oracleHcmConnector } from "./sources/oracle_hcm";
import { phenomConnector } from "./sources/phenom";
import { remoteOkConnector } from "./sources/remoteok";
import { remotiveConnector } from "./sources/remotive";
import { smartRecruitersConnector } from "./sources/smartrecruiters";
import { workableConnector } from "./sources/workable";
import { workdayConnector } from "./sources/workday";
import { createSupabaseAdmin } from "./supabaseAdmin";
import type { SourceConnector } from "./types";

const CONNECTORS: Record<string, SourceConnector> = {
  greenhouse: greenhouseConnector,
  lever: leverConnector,
  ashby: ashbyConnector,
  smartrecruiters: smartRecruitersConnector,
  workable: workableConnector,
  workday: workdayConnector,
  eightfold: eightfoldConnector,
  oracle_hcm: oracleHcmConnector,
  phenom: phenomConnector,
  amazon_jobs: amazonJobsConnector,
  himalayas: himalayasConnector,
  jobicy: jobicyConnector,
  remoteok: remoteOkConnector,
  remotive: remotiveConnector,
  jooble: joobleConnector,
};

function parseArgs(argv: string[]): {
  source: string;
  skip: Set<string>;
  dryRun: boolean;
} {
  let source = "all";
  const skip = new Set<string>();
  let dryRun = false;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--source=")) {
      source = arg.slice("--source=".length).trim().toLowerCase();
    } else if (arg.startsWith("--skip=")) {
      for (const s of arg.slice("--skip=".length).split(",")) {
        const clean = s.trim().toLowerCase();
        if (clean) skip.add(clean);
      }
    }
  }

  return { source, skip, dryRun };
}

async function main(): Promise<void> {
  loadEnvLocalIfPresent();
  const { source, skip, dryRun } = parseArgs(process.argv.slice(2));

  const requestedKeys = (
    source === "all"
      ? Object.keys(CONNECTORS)
      : source
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
  ).filter((k) => !skip.has(k));

  const unknown = requestedKeys.filter((k) => !CONNECTORS[k]);
  if (requestedKeys.length === 0 || unknown.length > 0) {
    console.error(
      `Unknown --source="${source}". Valid options: all, ${Object.keys(CONNECTORS).join(", ")}`
    );
    process.exit(1);
  }

  const selected = requestedKeys.map((k) => CONNECTORS[k]);

  if (dryRun) {
    let totalKept = 0;

    for (const connector of selected) {
      console.log(`\n=== Running ${connector.id} (dry-run) ===`);
      const started = Date.now();
      const result = await connector.run();
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      totalKept += result.listings.length;

      const flaggedCount = result.listings.filter((l) => l.scam_flag).length;
      const internCount = result.listings.filter(
        (l) => l.employment_type === "internship" || l.employment_type === "apprenticeship" || l.employment_type === "graduate_trainee"
      ).length;
      console.log(
        `Fetched: ${result.fetchedCount} | India kept: ${result.listings.length} | Intern/GET/Apprentice: ${internCount} | Scam-flagged: ${flaggedCount} (${secs}s)`
      );

      if (result.warnings.length > 0) {
        console.log(`Warnings (${result.warnings.length}):`);
        for (const w of result.warnings.slice(0, 10)) console.log(`  - ${w}`);
      }

      if (result.listings.length > 0) {
        console.log("Sample (first 2 cleaned items):");
        console.log(JSON.stringify(result.listings.slice(0, 2), null, 2));
      }
    }

    console.log(`\nDry-run complete. Total India-eligible listings: ${totalKept}`);
    return;
  }

  const supabase = createSupabaseAdmin();
  let hasErrors = false;

  for (const connector of selected) {
    console.log(`\n=== Syncing ${connector.id} -> Supabase ===`);
    const started = Date.now();
    const result = await connector.run();
    const summary = await syncConnectorResultToSupabase(supabase, result);
    const secs = ((Date.now() - started) / 1000).toFixed(1);

    if (summary.status === "error") {
      hasErrors = true;
      console.error(`ERROR (${summary.sourceId}): ${summary.errorMessage}`);
      continue;
    }

    console.log(
      `OK (${secs}s) | fetched: ${summary.fetchedCount} | inserted: ${summary.insertedCount} | updated: ${summary.updatedCount} | cross-source dupes skipped: ${summary.skippedCrossSourceDupes} | expired: ${summary.expiredCount} | raw pruned: ${summary.rawPrunedCount}`
    );
    if (summary.warnings.length > 0) {
      console.log(`Warnings (${summary.warnings.length}):`);
      for (const w of summary.warnings.slice(0, 10)) console.log(`  - ${w}`);
    }
  }

  const { count } = await supabase
    .from("listings")
    .select("*", { count: "exact", head: true })
    .eq("status", "active");

  console.log(`\nSync finished. Total active listings in Supabase: ${count ?? "?"}`);
  if (hasErrors) process.exit(1);
}

main().catch((err) => {
  console.error("Collector runner failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
