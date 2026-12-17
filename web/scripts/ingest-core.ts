import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  isRunHistoryFilename,
  parseRunFromText,
  sortRuns,
} from "../shared/parseRun";
import type { RunSummary } from "../src/types";

export type { RunSummary };

export type IngestResult = {
  loadedAt: string;
  source: string;
  steamId: number | null;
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
  steamId?: number,
): IngestResult {
  const files = fs.existsSync(historyPath)
    ? fs.readdirSync(historyPath).filter((f) => isRunHistoryFilename(f))
    : [];

  const runs: RunSummary[] = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(historyPath, f), "utf8");
    const summary = parseRunFromText(text, f, steamId);
    if (summary) runs.push(summary);
  }

  return {
    loadedAt: new Date().toISOString(),
    source: historyPath,
    steamId: steamId ?? null,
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
  steamId?: number,
): IngestResult {
  if (!fs.existsSync(historyPath)) {
    return {
      loadedAt: new Date().toISOString(),
      source: historyPath,
      steamId: steamId ?? null,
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