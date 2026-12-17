import type { RunSummary, RunsPayload } from "./types";

const RUNS_KEY = "sts2-analytics-runs-v1";
const STEAM_KEY = "sts2-analytics-steam-id";

export function loadSteamId(): number | undefined {
  const raw = localStorage.getItem(STEAM_KEY);
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

export function saveSteamId(id: number | undefined): void {
  if (id == null) localStorage.removeItem(STEAM_KEY);
  else localStorage.setItem(STEAM_KEY, String(id));
}

export function loadStoredPayload(): RunsPayload | null {
  try {
    const raw = localStorage.getItem(RUNS_KEY);
    if (!raw) return null;
    const runs = JSON.parse(raw) as RunSummary[];
    if (!Array.isArray(runs)) return null;
    return {
      loadedAt: new Date().toISOString(),
      source: "Saved in this browser",
      steamId: loadSteamId() ?? null,
      runs,
    };
  } catch {
    return null;
  }
}

export function saveRunsToStorage(runs: RunSummary[]): void {
  localStorage.setItem(RUNS_KEY, JSON.stringify(runs));
}

export function clearStoredRuns(): void {
  localStorage.removeItem(RUNS_KEY);
}