import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  inferProfilePlayerIds,
  steamIdFromHistoryPath,
} from "../shared/inferProfilePlayer";
import {
  isRunHistoryFilename,
  parseRunFromText,
  sortRuns,
} from "../shared/parseRun";
import { isLikelySteamId, quoteSteamIdsInRunJson } from "../shared/steamIdString";
import type { RunSummary } from "../src/types";

export type { RunSummary };

export type IngestResult = {
  loadedAt: string;
  source: string;
  profilePlayerIds: string[];
  steamId: string | null;
  runs: RunSummary[];
};

export function defaultHistoryPath(): string {
  return path.join(
    os.homedir(),
    "Library/Application Support/SlayTheSpire2/steam/76561197993307435/profile1/saves/history",
  );
}

export function ingestRuns(
  historyPath: string,
  steamId?: string | number,
): IngestResult {
  const files = fs.existsSync(historyPath)
    ? fs.readdirSync(historyPath).filter((f) => isRunHistoryFilename(f))
    : [];

  const snapshots: { players?: { id?: string | number }[] }[] = [];
  const texts: { f: string; text: string }[] = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(historyPath, f), "utf8");
    texts.push({ f, text });
    try {
      snapshots.push(
        JSON.parse(quoteSteamIdsInRunJson(text)) as {
          players?: { id?: string | number }[];
        },
      );
    } catch {
      /* skip */
    }
  }

  const pathSteam = steamIdFromHistoryPath(historyPath);
  const hints = [
    ...(steamId != null ? [String(steamId)] : []),
    ...(pathSteam != null ? [pathSteam] : []),
  ];
  const profilePlayerIds = inferProfilePlayerIds(snapshots, hints);

  const runs: RunSummary[] = [];
  for (const { f, text } of texts) {
    const summary = parseRunFromText(text, f, { profilePlayerIds });
    if (summary) runs.push(summary);
  }

  return {
    loadedAt: new Date().toISOString(),
    source: historyPath,
    profilePlayerIds,
    steamId: profilePlayerIds.find(isLikelySteamId) ?? null,
    runs: sortRuns(runs),
  };
}

export function writeRunsJson(outPath: string, data: IngestResult): void {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
}

let cache: { fingerprint: string; data: IngestResult } | null = null;

function historyFingerprint(historyPath: string): string {
  if (!fs.existsSync(historyPath)) return "missing";
  const files = fs.readdirSync(historyPath).filter((f) => isRunHistoryFilename(f));
  let latest = 0;
  for (const f of files) {
    const m = fs.statSync(path.join(historyPath, f)).mtimeMs;
    if (m > latest) latest = m;
  }
  return `${files.length}:${latest}`;
}

export function ingestRunsCached(
  historyPath: string,
  steamId?: string | number,
): IngestResult {
  if (!fs.existsSync(historyPath)) {
    return {
      loadedAt: new Date().toISOString(),
      source: historyPath,
      profilePlayerIds: steamId != null ? [String(steamId)] : [],
      steamId: steamId != null ? String(steamId) : null,
      runs: [],
    };
  }

  const fingerprint = historyFingerprint(historyPath);
  if (cache && cache.fingerprint === fingerprint) {
    return cache.data;
  }

  const data = ingestRuns(historyPath, steamId);
  cache = { fingerprint, data };
  return data;
}

export function clearIngestCache(): void {
  cache = null;
}