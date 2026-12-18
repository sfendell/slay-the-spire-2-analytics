import { migrateRunBadges } from "../shared/badges";
import { sanitizeProfilePlayerIds } from "../shared/partnerAscension";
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
    runBadges: migrateRunBadges(run.badges, run.runBadges),
    partyBadges: run.partyBadges,
    modifiers: run.modifiers ?? [],
    acts: run.acts ?? [],
    isCustomGame: run.isCustomGame ?? false,
    dreadStreak: run.dreadStreak ?? null,
    platformType: run.platformType ?? null,
    playerCount: run.playerCount ?? (run.otherPlayerIds?.length ? 2 : 1),
    otherPlayerIds: run.otherPlayerIds ?? [],
  };
}

/** Bump when stored run shape changes so stale caches are not silently empty. */
const RUNS_KEY = "sts2-analytics-runs-v5";

export function loadStoredPayload(): RunsPayload | null {
  try {
    const raw = localStorage.getItem(RUNS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      runs: RunSummary[];
      profilePlayerIds?: string[];
    };
    if (!parsed || !Array.isArray(parsed.runs)) return null;
    const runs = parsed.runs.map(normalizeRun);
    const profilePlayerIds = sanitizeProfilePlayerIds(
      parsed.profilePlayerIds ?? [],
    );
    return {
      loadedAt: new Date().toISOString(),
      source: "Saved in this browser",
      profilePlayerIds,
      steamId:
        profilePlayerIds.find((id) => id.length >= 16 && /^\d+$/.test(id)) ??
        null,
      runs,
    };
  } catch {
    return null;
  }
}

export function saveRunsToStorage(
  runs: RunSummary[],
  profilePlayerIds: string[],
): void {
  localStorage.setItem(
    RUNS_KEY,
    JSON.stringify({ runs, profilePlayerIds }),
  );
}

export function clearStoredRuns(): void {
  localStorage.removeItem(RUNS_KEY);
}