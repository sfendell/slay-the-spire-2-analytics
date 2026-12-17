import type { RunSummary } from "../src/types";

type RawPlayer = {
  id?: number;
  character?: string;
  deck?: unknown[];
  relics?: Array<{ id?: string }>;
  badges?: Array<{ id?: string; rarity?: string }>;
  potions?: unknown[];
};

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
  players?: RawPlayer[];
  map_point_history?: unknown[][];
  modifiers?: string[];
  is_custom_game?: boolean;
  dread_streak?: number;
  platform_type?: string;
};

function pickPlayer(
  players: RawPlayer[] | undefined,
  steamId: number | undefined,
): RawPlayer | null {
  if (!players?.length) return null;
  if (steamId != null) {
    const mine = players.find((p) => p.id === steamId);
    if (mine) return mine;
  }
  return players[0];
}

function countFloors(map: RawRun["map_point_history"]): number {
  if (!map?.length) return 0;
  let n = 0;
  for (const act of map) {
    if (Array.isArray(act)) n += act.length;
  }
  return n;
}

function extractFacedEncounters(map: RawRun["map_point_history"]): {
  elitesFaced: string[];
  bossesFaced: string[];
} {
  const elites = new Set<string>();
  const bosses = new Set<string>();

  for (const act of map ?? []) {
    if (!Array.isArray(act)) continue;
    for (const node of act) {
      if (!node || typeof node !== "object") continue;
      const rooms = (node as { rooms?: unknown[] }).rooms;
      for (const room of rooms ?? []) {
        if (!room || typeof room !== "object") continue;
        const r = room as { model_id?: string; room_type?: string };
        const mid = r.model_id;
        if (!mid?.startsWith("ENCOUNTER.")) continue;
        if (r.room_type === "elite" || mid.endsWith("_ELITE")) elites.add(mid);
        if (r.room_type === "boss" || mid.endsWith("_BOSS")) bosses.add(mid);
      }
    }
  }

  return {
    elitesFaced: [...elites],
    bossesFaced: [...bosses],
  };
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

  const player = pickPlayer(raw.players, steamId);
  const id = (fileName.split("/").pop() ?? fileName).replace(/\.run$/, "");
  const startFromName = /^\d+$/.test(id) ? Number(id) : null;

  const relics =
    player?.relics?.map((r) => r.id).filter((x): x is string => Boolean(x)) ??
    [];
  const deckCardIds = [
    ...new Set(
      player?.deck
        ?.map((c) => (c as { id?: string }).id)
        .filter((x): x is string => Boolean(x)) ?? [],
    ),
  ];
  const badges =
    player?.badges
      ?.map((b) => {
        if (!b.id) return null;
        return b.rarity ? `${b.id} (${b.rarity})` : b.id;
      })
      .filter((x): x is string => x != null) ?? [];

  const faced = extractFacedEncounters(raw.map_point_history);
  const killed = raw.killed_by_encounter ?? "NONE.NONE";
  if (killed.endsWith("_ELITE")) faced.elitesFaced.push(killed);
  if (killed.endsWith("_BOSS")) faced.bossesFaced.push(killed);

  return {
    id,
    startTime: raw.start_time ?? startFromName,
    runTimeSeconds: raw.run_time ?? null,
    ascension: raw.ascension ?? 0,
    gameMode: raw.game_mode ?? "unknown",
    win: Boolean(raw.win),
    wasAbandoned: Boolean(raw.was_abandoned),
    character: player?.character ?? "UNKNOWN",
    buildId: raw.build_id ?? "unknown",
    killedByEncounter: raw.killed_by_encounter ?? "NONE.NONE",
    killedByEvent: raw.killed_by_event ?? "NONE.NONE",
    acts: raw.acts ?? [],
    playerCount: raw.players?.length ?? 0,
    seed: raw.seed ?? null,
    floorsVisited: countFloors(raw.map_point_history),
    deckSize: player?.deck?.length ?? 0,
    relicCount: relics.length,
    relics,
    deckCards: deckCardIds,
    elitesFaced: [...new Set(faced.elitesFaced)],
    bossesFaced: [...new Set(faced.bossesFaced)],
    badges,
    modifiers: raw.modifiers ?? [],
    isCustomGame: Boolean(raw.is_custom_game),
    dreadStreak: raw.dread_streak ?? null,
    platformType: raw.platform_type ?? null,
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