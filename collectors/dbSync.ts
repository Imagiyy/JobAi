import type { SupabaseClient } from "@supabase/supabase-js";
import { extractBranches, getCanonicalDomain } from "../src/lib/fields";
import type { ConnectorResult, NormalizedListing } from "./types";

const CHUNK_SIZE = 100;
const DB_PAGE_SIZE = 1000;
const ATS_SOURCES = new Set([
  "greenhouse",
  "lever",
  "ashby",
  "smartrecruiters",
  "workable",
  "workday",
  "eightfold",
  "oracle_hcm",
  "phenom",
  "amazon_jobs",
]);

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function dedupBatch(listings: NormalizedListing[]): NormalizedListing[] {
  const seenExternal = new Set<string>();
  const seenDedupKey = new Set<string>();
  const out: NormalizedListing[] = [];

  for (const item of listings) {
    if (seenExternal.has(item.external_id)) continue;
    seenExternal.add(item.external_id);

    // Avoid inserting near-identical postings from the same source run.
    if (item.dedup_key && seenDedupKey.has(item.dedup_key)) continue;
    seenDedupKey.add(item.dedup_key);
    out.push(item);
  }

  return out;
}

export interface SyncSummary {
  sourceId: string;
  fetchedCount: number;
  keptCount: number;
  skippedCrossSourceDupes: number;
  insertedCount: number;
  updatedCount: number;
  expiredCount: number;
  rawPrunedCount: number;
  warnings: string[];
  status: "ok" | "error";
  errorMessage?: string;
}

export async function syncConnectorResultToSupabase(
  supabase: SupabaseClient,
  result: ConnectorResult
): Promise<SyncSummary> {
  const nowIso = new Date().toISOString();
  const todayDate = nowIso.slice(0, 10);
  const fourteenDaysAgoIso = new Date(
    Date.now() - 14 * 24 * 60 * 60 * 1000
  ).toISOString();
  const thirtyDaysAgoIso = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();
  const warnings = [...result.warnings];

  // 1. Open sync_runs audit record.
  const { data: runRow, error: runInsertErr } = await supabase
    .from("sync_runs")
    .insert({
      source_id: result.sourceId,
      started_at: nowIso,
      status: "running",
      fetched_count: result.fetchedCount,
    })
    .select("id")
    .single();

  if (runInsertErr || !runRow) {
    throw new Error(
      `Failed to open sync_runs row for ${result.sourceId}: ${runInsertErr?.message ?? "unknown error"}`
    );
  }

  const runId = runRow.id as string;
  let insertedCount = 0;
  let updatedCount = 0;
  let expiredCount = 0;
  let skippedCrossSourceDupes = 0;
  let rawPrunedCount = 0;

  try {
    // 2. Save unmodified raw payloads (deduped by external_id so Postgres ON CONFLICT never hits the same row twice).
    const seenRawIds = new Set<string>();
    const uniqueRawRecords = result.rawRecords.filter((r) => {
      if (seenRawIds.has(r.external_id)) return false;
      seenRawIds.add(r.external_id);
      return true;
    });
    for (const part of chunk(uniqueRawRecords, CHUNK_SIZE)) {
      const rawRows = part.map((r) => ({
        source_id: r.source_id,
        external_id: r.external_id,
        payload: r.payload,
        fetched_at: nowIso,
      }));
      const { error } = await supabase
        .from("raw_listings")
        .upsert(rawRows, { onConflict: "source_id,external_id" });
      if (error) {
        throw new Error(`raw_listings upsert failed: ${error.message}`);
      }
    }

    // 3. Deduplicate inside this batch.
    const batchUnique = dedupBatch(result.listings);

    // 4. For aggregator feeds, skip items already covered by any other active source in the last 14 days.
    let toUpsert = batchUnique;
    const isAts = ATS_SOURCES.has(result.sourceId);

    if (!isAts && batchUnique.length > 0) {
      const existingDupKeys = new Set<string>();
      for (const part of chunk(
        batchUnique.map((l) => l.dedup_key),
        CHUNK_SIZE
      )) {
        const { data: dupRows, error } = await supabase
          .from("listings")
          .select("dedup_key")
          .in("dedup_key", part)
          .neq("source_id", result.sourceId)
          .eq("status", "active")
          .gte("last_seen_at", fourteenDaysAgoIso);
        if (error) {
          throw new Error(`cross-source dedup lookup failed: ${error.message}`);
        }
        for (const row of dupRows ?? []) {
          existingDupKeys.add(row.dedup_key as string);
        }
      }

      toUpsert = batchUnique.filter((l) => {
        if (existingDupKeys.has(l.dedup_key)) {
          skippedCrossSourceDupes++;
          return false;
        }
        return true;
      });
    }

    // 5. Find which external_ids already exist so we can report accurate inserted vs updated counts.
    const existingIds = new Set<string>();
    for (const part of chunk(
      toUpsert.map((l) => l.external_id),
      CHUNK_SIZE
    )) {
      const { data: existingRows, error } = await supabase
        .from("listings")
        .select("external_id")
        .eq("source_id", result.sourceId)
        .in("external_id", part);
      if (error) {
        throw new Error(`existing listing check failed: ${error.message}`);
      }
      for (const row of existingRows ?? []) {
        existingIds.add(row.external_id as string);
      }
    }

    // 6. Upsert cleaned listings (with zero-downtime fallback before migration 006 is applied).
    let includeV6Cols = true;
    for (const part of chunk(toUpsert, CHUNK_SIZE)) {
      const buildRows = (withV6: boolean) =>
        part.map((l) => ({
          ...l,
          ...(withV6
            ? {
                canonical_domain: getCanonicalDomain(l),
                branches: extractBranches(l.title, l.summary_plain, l.field),
              }
            : {}),
          last_seen_at: nowIso,
          missing_runs_count: 0,
          status: "active",
        }));

      let { error } = await supabase
        .from("listings")
        .upsert(buildRows(includeV6Cols), { onConflict: "source_id,external_id" });

      if (
        error &&
        includeV6Cols &&
        (error.code === "PGRST204" || error.code === "42703") &&
        /canonical_domain|branches/i.test(error.message)
      ) {
        includeV6Cols = false;
        const retry = await supabase
          .from("listings")
          .upsert(buildRows(false), { onConflict: "source_id,external_id" });
        error = retry.error;
      }

      if (error) {
        throw new Error(`listings upsert failed: ${error.message}`);
      }
    }

    for (const l of toUpsert) {
      if (existingIds.has(l.external_id)) updatedCount++;
      else insertedCount++;
    }

    // 6b. Direct ATS feeds take priority: expire matching active duplicates in aggregator feeds.
    if (isAts && toUpsert.length > 0) {
      const aggSources = ["jooble", "himalayas", "jobicy", "remoteok", "remotive"];
      for (const part of chunk(
        toUpsert.map((l) => l.dedup_key).filter(Boolean),
        CHUNK_SIZE
      )) {
        const { data: superseded, error: supErr } = await supabase
          .from("listings")
          .update({ status: "expired" })
          .in("source_id", aggSources)
          .in("dedup_key", part)
          .eq("status", "active")
          .select("id");
        if (supErr) {
          warnings.push(`aggregator supersede check failed: ${supErr.message}`);
        } else {
          expiredCount += superseded?.length ?? 0;
        }
      }
    }

    // 7. Safe paginated expiry sweep (avoids PostgREST's 1,000-row cap!).
    // Skip ATS absence sweep if the run had board fetch warnings or zero items.
    if (isAts && result.warnings.length === 0 && toUpsert.length > 0) {
      const seenSet = new Set(toUpsert.map((l) => l.external_id));
      const allActive: Array<{
        id: string;
        external_id: string;
        missing_runs_count: number | null;
      }> = [];

      for (let page = 0; page < 20; page++) {
        const from = page * DB_PAGE_SIZE;
        const to = from + DB_PAGE_SIZE - 1;
        const { data: pageRows, error } = await supabase
          .from("listings")
          .select("id, external_id, missing_runs_count")
          .eq("source_id", result.sourceId)
          .eq("status", "active")
          .order("id", { ascending: true })
          .range(from, to);
        if (error) {
          throw new Error(`active listing sweep failed: ${error.message}`);
        }
        const batch = pageRows ?? [];
        allActive.push(...batch);
        if (batch.length < DB_PAGE_SIZE) break;
      }

      // Group IDs by next missing_runs_count so updates are batched instead of N sequential calls.
      const toExpireIds: string[] = [];
      const toBumpByCount = new Map<number, string[]>();

      for (const row of allActive) {
        if (!seenSet.has(row.external_id)) {
          const nextCount = (row.missing_runs_count ?? 0) + 1;
          if (nextCount >= 2) {
            toExpireIds.push(row.id);
          } else {
            const list = toBumpByCount.get(nextCount) ?? [];
            list.push(row.id);
            toBumpByCount.set(nextCount, list);
          }
        }
      }

      for (const [nextCount, ids] of toBumpByCount) {
        for (const part of chunk(ids, CHUNK_SIZE)) {
          const { error: updErr } = await supabase
            .from("listings")
            .update({ missing_runs_count: nextCount })
            .in("id", part);
          if (updErr) {
            throw new Error(`missing_runs update failed: ${updErr.message}`);
          }
        }
      }

      for (const part of chunk(toExpireIds, CHUNK_SIZE)) {
        const { error: expErr } = await supabase
          .from("listings")
          .update({ missing_runs_count: 2, status: "expired" })
          .in("id", part);
        if (expErr) {
          throw new Error(`expiry update failed: ${expErr.message}`);
        }
      }
      expiredCount += toExpireIds.length;
    }

    // Expire any active listings past their application deadline or unseen for >30 days.
    const { data: pastDeadline, error: dlErr } = await supabase
      .from("listings")
      .update({ status: "expired" })
      .eq("source_id", result.sourceId)
      .eq("status", "active")
      .lt("deadline", todayDate)
      .select("id");
    if (dlErr) warnings.push(`deadline expiry failed: ${dlErr.message}`);
    else expiredCount += pastDeadline?.length ?? 0;

    const { data: staleRows, error: staleErr } = await supabase
      .from("listings")
      .update({ status: "expired" })
      .eq("source_id", result.sourceId)
      .eq("status", "active")
      .lt("last_seen_at", thirtyDaysAgoIso)
      .select("id");
    if (staleErr) warnings.push(`stale expiry failed: ${staleErr.message}`);
    else expiredCount += staleRows?.length ?? 0;

    // 8. Prune old raw_listings (>30 days) to stay well within Supabase Free 500 MB.
    const { data: pruned, error: pruneErr } = await supabase.rpc(
      "prune_old_raw_listings",
      { days_to_keep: 30 }
    );
    if (!pruneErr && typeof pruned === "number") {
      rawPrunedCount = pruned;
    } else if (pruneErr) {
      warnings.push(`raw_listings prune failed: ${pruneErr.message}`);
    }

    // 9. Record source timestamp and close sync_runs.
    await supabase
      .from("sources")
      .update({ last_synced_at: nowIso })
      .eq("id", result.sourceId);

    const warningNote =
      warnings.length > 0 ? warnings.join(" | ").slice(0, 1000) : null;

    await supabase
      .from("sync_runs")
      .update({
        finished_at: new Date().toISOString(),
        status: "ok",
        fetched_count: result.fetchedCount,
        inserted_count: insertedCount,
        updated_count: updatedCount,
        expired_count: expiredCount,
        error_message: warningNote,
      })
      .eq("id", runId);

    return {
      sourceId: result.sourceId,
      fetchedCount: result.fetchedCount,
      keptCount: toUpsert.length,
      skippedCrossSourceDupes,
      insertedCount,
      updatedCount,
      expiredCount,
      rawPrunedCount,
      warnings,
      status: "ok",
    };
  } catch (err) {
    const errorMessage = (err instanceof Error ? err.message : String(err)).slice(
      0,
      1000
    );
    await supabase
      .from("sync_runs")
      .update({
        finished_at: new Date().toISOString(),
        status: "error",
        fetched_count: result.fetchedCount,
        inserted_count: insertedCount,
        updated_count: updatedCount,
        expired_count: expiredCount,
        error_message: errorMessage,
      })
      .eq("id", runId);

    return {
      sourceId: result.sourceId,
      fetchedCount: result.fetchedCount,
      keptCount: 0,
      skippedCrossSourceDupes,
      insertedCount,
      updatedCount,
      expiredCount,
      rawPrunedCount,
      warnings,
      status: "error",
      errorMessage,
    };
  }
}
