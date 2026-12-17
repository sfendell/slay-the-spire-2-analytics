import type { FacedEncounter, RunSummary, RunsPayload } from "./types";

function migrateEncounters(
  ids: string[] | undefined,
  structured: FacedEncounter[] | undefined,
): FacedEncounter[] {
  if (structured?.length) return structured;
  return (ids ?? []).map((id) => ({ id, actIndex: -1 }));
}

export function normalizeRun(run: RunSummary): RunSummary {
  const eliteEncounters = migrateEncounters(
    run.elitesFaced,
    run.eliteEncounters,
  );
  const bossEncounters = migrateEncounters(
    run.bossesFaced,
    run.bossEncounters,
  );
  return {
    ...run,
    floorsVisited: run.floorsVisited ?? 0,
    deckSize: run.deckSize ?? 0,
    relicCount: run.relicCount ?? run.relics?.length ?? 0,
    relics: run.relics ?? [],
    deckCards: run.deckCards ?? [],
    elitesFaced: run.elitesFaced ?? eliteEncounters.map((e) => e.id),
    bossesFaced: run.bossesFaced ?? bossEncounters.map((e) => e.id),
    eliteEncounters,
    bossEncounters,
    actsReached:
      run.actsReached ?? Math.max(run.acts?.length ?? 0, 0),
    deathActIndex: run.deathActIndex ?? null,
    badges: run.badges ?? [],
    modifiers: run.modifiers ?? [],
    acts: run.acts ?? [],
    isCustomGame: run.isCustomGame ?? false,
    dreadStreak: run.dreadStreak ?? null,
    platformType: run.platformType ?? null,
  };
}

/** Bump when stored run shape changes so stale caches are not silently empty. */
const RUNS_KEY = "sts2-analytics-runs-v4";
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
    const parsed = JSON.parse(raw) as RunSummary[];
    if (!Array.isArray(parsed)) return null;
    const runs = parsed.map(normalizeRun);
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