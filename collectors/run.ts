import { loadEnvLocalIfPresent } from "./env";
import { greenhouseConnector } from "./sources/greenhouse";
import { himalayasConnector } from "./sources/himalayas";
import { jobicyConnector } from "./sources/jobicy";
import { joobleConnector } from "./sources/jooble";
import type { SourceConnector } from "./types";

const CONNECTORS: Record<string, SourceConnector> = {
  greenhouse: greenhouseConnector,
  himalayas: himalayasConnector,
  jobicy: jobicyConnector,
  jooble: joobleConnector,
};

function parseArgs(argv: string[]): { source: string; dryRun: boolean } {
  let source = "all";
  let dryRun = false;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--source=")) {
      source = arg.slice("--source=".length).trim().toLowerCase();
    }
  }

  return { source, dryRun };
}

async function main(): Promise<void> {
  loadEnvLocalIfPresent();
  const { source, dryRun } = parseArgs(process.argv.slice(2));

  const selected =
    source === "all"
      ? Object.values(CONNECTORS)
      : CONNECTORS[source]
        ? [CONNECTORS[source]]
        : [];

  if (selected.length === 0) {
    console.error(
      `Unknown --source="${source}". Valid options: all, ${Object.keys(CONNECTORS).join(", ")}`
    );
    process.exit(1);
  }

  if (!dryRun) {
    console.log(
      "Database sync mode is wired in Task 4. Re-run with --dry-run for now to inspect live cleaned output."
    );
    process.exit(0);
  }

  let totalKept = 0;

  for (const connector of selected) {
    console.log(`\n=== Running ${connector.id} (dry-run) ===`);
    const result = await connector.run();
    totalKept += result.listings.length;

    const flaggedCount = result.listings.filter((l) => l.scam_flag).length;
    console.log(
      `Fetched: ${result.fetchedCount} | India-eligible kept: ${result.listings.length} | Scam-flagged: ${flaggedCount}`
    );

    if (result.warnings.length > 0) {
      console.log("Warnings:");
      for (const w of result.warnings) console.log(`  - ${w}`);
    }

    if (result.listings.length > 0) {
      console.log("Sample (first 2 cleaned items):");
      console.log(JSON.stringify(result.listings.slice(0, 2), null, 2));
    }
  }

  console.log(`\nDry-run complete. Total India-eligible listings: ${totalKept}`);
}

main().catch((err) => {
  console.error("Collector runner failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
