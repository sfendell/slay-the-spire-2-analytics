import {
  SOLO_PLAYER_ID,
  isLikelySteamId,
  normalizePlayerId,
} from "./steamIdString";

type PlayerSnap = { id?: string | number };

export type RunPlayerSnap = { players?: PlayerSnap[] };

/**
 * Pick which `players[].id` values belong to the uploader (not co-op partners).
 */
export function inferProfilePlayerIds(
  runs: RunPlayerSnap[],
  hintIds: (string | number)[] = [],
): string[] {
  const presence = runPresenceCounts(runs);
  const ordered: string[] = [];
  const seen = new Set<string>();

  const add = (id: string | number | undefined) => {
    if (id == null) return;
    const key = normalizePlayerId(id);
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(key);
  };

  for (const hint of hintIds) {
    if (
      isLikelySteamId(hint) ||
      normalizePlayerId(hint) === SOLO_PLAYER_ID
    ) {
      add(hint);
    }
  }

  if (!ordered.some(isLikelySteamId)) {
    add(bestSteamIdByPresence(presence));
  }

  if ((presence.get(SOLO_PLAYER_ID) ?? 0) > 0) add(SOLO_PLAYER_ID);

  if (!ordered.length) add(bestSteamIdByPresence(presence));
  if (!ordered.length) add(SOLO_PLAYER_ID);

  return ordered;
}

function runPresenceCounts(runs: RunPlayerSnap[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const raw of runs) {
    const ids = new Set<string>();
    for (const p of raw.players ?? []) {
      if (p.id != null) ids.add(normalizePlayerId(p.id));
    }
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

function bestSteamIdByPresence(
  presence: Map<string, number>,
): string | undefined {
  let best: string | undefined;
  let bestN = 0;
  for (const [id, n] of presence) {
    if (!isLikelySteamId(id)) continue;
    if (n > bestN) {
      bestN = n;
      best = id;
    }
  }
  return best;
}

export function steamIdFromHistoryPath(historyPath: string): string | undefined {
  const m = historyPath.replace(/\\/g, "/").match(/\/steam\/(\d{16,})\//i);
  return m?.[1];
}

/** Unique Steam IDs seen across all runs (e.g. for name lookup). */
export function uniqueSteamIdsFromRuns(runs: RunPlayerSnap[]): string[] {
  const set = new Set<string>();
  for (const raw of runs) {
    for (const p of raw.players ?? []) {
      if (p.id != null && isLikelySteamId(p.id)) {
        set.add(normalizePlayerId(p.id));
      }
    }
  }
  return [...set].sort();
}

export { isLikelySteamId } from "./steamIdString";