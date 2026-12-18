import {
  actIndexOfEncounterInMap,
  extractFacedEncounters,
} from "./encounters";
import {
  idsEqual,
  isLikelySteamId,
  normalizePlayerId,
  quoteSteamIdsInRunJson,
} from "./steamIdString";
import type { RunBadge, RunSummary } from "../src/types";

type RawPlayer = {
  id?: string | number;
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

export type ParseRunOptions = {
  profilePlayerIds?: string[];
  /** @deprecated use profilePlayerIds */
  steamId?: string | number;
};

function pickPlayer(
  players: RawPlayer[] | undefined,
  options: ParseRunOptions | undefined,
): RawPlayer | null {
  if (!players?.length) return null;
  const tryIds =
    options?.profilePlayerIds?.length
      ? options.profilePlayerIds
      : options?.steamId != null
        ? [normalizePlayerId(options.steamId)]
        : [];
  for (const pid of tryIds) {
    const mine = players.find((p) => idsEqual(p.id, pid));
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

export function isRunHistoryFilename(name: string): boolean {
  const base = name.split("/").pop() ?? name;
  return base.endsWith(".run") && !base.endsWith(".run.backup");
}

export function parseRunFromText(
  text: string,
  fileName: string,
  options?: ParseRunOptions | number | string,
): RunSummary | null {
  const opts: ParseRunOptions | undefined =
    typeof options === "number" || typeof options === "string"
      ? { steamId: options }
      : options;
  if (!isRunHistoryFilename(fileName)) return null;

  let raw: RawRun;
  try {
    raw = JSON.parse(quoteSteamIdsInRunJson(text)) as RawRun;
  } catch {
    return null;
  }

  const player = pickPlayer(raw.players, opts);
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
  const runBadges =
    player?.badges
      ?.map((b) => {
        if (!b.id) return null;
        return { id: b.id, rarity: b.rarity?.toLowerCase() ?? "unknown" };
      })
      .filter((x): x is { id: string; rarity: string } => x != null) ?? [];
  const badges = runBadges.map((b) =>
    b.rarity && b.rarity !== "unknown"
      ? `${b.id} (${b.rarity})`
      : b.id,
  );

  const map = raw.map_point_history;
  const faced = extractFacedEncounters(map);
  const killed = raw.killed_by_encounter ?? "NONE.NONE";
  const killAct = actIndexOfEncounterInMap(map, killed);
  if (killed.endsWith("_ELITE") && killAct != null) {
    if (!faced.elites.some((e) => e.id === killed && e.actIndex === killAct)) {
      faced.elites.push({ id: killed, actIndex: killAct });
    }
  }
  if (killed.endsWith("_BOSS") && killAct != null) {
    if (!faced.bosses.some((e) => e.id === killed && e.actIndex === killAct)) {
      faced.bosses.push({ id: killed, actIndex: killAct });
    }
  }

  const elitesFaced = [...new Set(faced.elites.map((e) => e.id))];
  const bossesFaced = [...new Set(faced.bosses.map((e) => e.id))];

  const myPlayerId = player?.id;
  const otherPlayerIds = [
    ...new Set(
      (raw.players ?? [])
        .map((p) => p.id)
        .filter(
          (id): id is string | number =>
            id != null && !idsEqual(id, myPlayerId) && isLikelySteamId(id),
        )
        .map((id) => normalizePlayerId(id)),
    ),
  ];

  let partyBadges: Record<string, RunBadge[]> | undefined;
  if ((raw.players?.length ?? 0) > 1) {
    const map: Record<string, RunBadge[]> = {};
    for (const p of raw.players ?? []) {
      if (p.id == null || !isLikelySteamId(p.id)) continue;
      const pid = normalizePlayerId(p.id);
      const list =
        p.badges
          ?.map((b) => {
            if (!b.id) return null;
            return {
              id: b.id.toUpperCase(),
              rarity: b.rarity?.toLowerCase() ?? "unknown",
            };
          })
          .filter((x): x is { id: string; rarity: string } => x != null) ?? [];
      if (list.length) map[pid] = list;
    }
    if (Object.keys(map).length > 0) partyBadges = map;
  }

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
    otherPlayerIds,
    seed: raw.seed ?? null,
    floorsVisited: countFloors(raw.map_point_history),
    deckSize: player?.deck?.length ?? 0,
    relicCount: relics.length,
    relics,
    deckCards: deckCardIds,
    elitesFaced,
    bossesFaced,
    eliteEncounters: faced.elites,
    bossEncounters: faced.bosses,
    actsReached: map?.length ?? raw.acts?.length ?? 0,
    deathActIndex: killAct,
    badges,
    runBadges,
    partyBadges,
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