import type { RunSummary } from "../src/types";

type RawRun = {
  ascension?: number;
  game_mode?: string;
  win?: boolean;
  was_abandoned?: boolean;
  build_id?: string;
  killed_by_encounter?: string;
  killed_by_event?: string;
  acts?: string[];
  start_time?: number;
  run_time?: number;
  seed?: string;
  players?: Array<{ id?: number; character?: string }>;
};

function pickCharacter(
  players: RawRun["players"],
  steamId: number | undefined,
): string {
  if (!players?.length) return "UNKNOWN";
  if (steamId != null) {
    const mine = players.find((p) => p.id === steamId);
    if (mine?.character) return mine.character;
  }
  return players[0].character ?? "UNKNOWN";
}

export function isRunHistoryFilename(name: string): boolean {
  const base = name.split("/").pop() ?? name;
  return base.endsWith(".run") && !base.endsWith(".run.backup");
}

export function parseRunFromText(
  text: string,
  fileName: string,
  steamId?: number,
): RunSummary | null {
  if (!isRunHistoryFilename(fileName)) return null;

  let raw: RawRun;
  try {
    raw = JSON.parse(text) as RawRun;
  } catch {
    return null;
  }

  const id = (fileName.split("/").pop() ?? fileName).replace(/\.run$/, "");
  const startFromName = /^\d+$/.test(id) ? Number(id) : null;

  return {
    id,
    startTime: raw.start_time ?? startFromName,
    runTimeSeconds: raw.run_time ?? null,
    ascension: raw.ascension ?? 0,
    gameMode: raw.game_mode ?? "unknown",
    win: Boolean(raw.win),
    wasAbandoned: Boolean(raw.was_abandoned),
    character: pickCharacter(raw.players, steamId),
    buildId: raw.build_id ?? "unknown",
    killedByEncounter: raw.killed_by_encounter ?? "NONE.NONE",
    killedByEvent: raw.killed_by_event ?? "NONE.NONE",
    acts: raw.acts ?? [],
    playerCount: raw.players?.length ?? 0,
    seed: raw.seed ?? null,
  };
}

export function sortRuns(runs: RunSummary[]): RunSummary[] {
  return [...runs].sort((a, b) => (b.startTime ?? 0) - (a.startTime ?? 0));
}

export function mergeRuns(
  existing: RunSummary[],
  incoming: RunSummary[],
): RunSummary[] {
  const map = new Map<string, RunSummary>();
  for (const r of existing) map.set(r.id, r);
  for (const r of incoming) map.set(r.id, r);
  return sortRuns([...map.values()]);
}