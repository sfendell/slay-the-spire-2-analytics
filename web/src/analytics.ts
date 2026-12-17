import {
  encounterItemKey,
  facedEncounterKeys,
  parseEncounterItemKey,
  runReachedAct,
} from "../shared/encounters";
import type { RunSummary } from "./types";
import { formatGameId } from "./utils";

export type DeathStat = {
  id: string;
  label: string;
  count: number;
  actIndex?: number | null;
};

export type LiftStat = {
  id: string;
  label: string;
  winWith: number;
  lossWith: number;
  /** Runs (in the skew sample) that included this item */
  appearances: number;
  /** Share of those runs that were wins: winWith / appearances */
  winRate: number;
  /** Share of those runs that were losses: lossWith / appearances */
  lossRate: number;
  /** (winRate/lossRate − 1)×100; +∞ when lossRate is 0 and winRate > 0 */
  delta: number;
};

/** Relative lift: (win share ÷ loss share − 1)×100 among runs with the item. */
export function liftRelativeDelta(winShare: number, lossShare: number): number {
  if (lossShare <= 0) {
    return winShare > 0 ? Infinity : 0;
  }
  if (winShare <= 0) return -100;
  return (winShare / lossShare - 1) * 100;
}

export function winRuns(runs: RunSummary[]): RunSummary[] {
  return runs.filter((r) => r.win && !r.wasAbandoned);
}

export function lossRuns(runs: RunSummary[]): RunSummary[] {
  return runs.filter((r) => !r.win);
}

export function defeatRuns(runs: RunSummary[]): RunSummary[] {
  return runs.filter((r) => !r.win && !r.wasAbandoned);
}

export function encounterTier(
  id: string,
): "boss" | "elite" | "normal" | "unknown" {
  if (!id || id === "NONE.NONE") return "unknown";
  if (id.endsWith("_BOSS")) return "boss";
  if (id.endsWith("_ELITE")) return "elite";
  if (id.endsWith("_NORMAL")) return "normal";
  return "unknown";
}

export function filterInsightsByAct(
  runs: RunSummary[],
  actFilter: number | "all",
): RunSummary[] {
  if (actFilter === "all") return runs;
  return runs.filter((r) => runReachedAct(r, actFilter));
}

export function deathsByEncounterTier(
  runs: RunSummary[],
  tier: "boss" | "elite" | "normal",
  actFilter: number | "all" = "all",
): DeathStat[] {
  const withAct = tier === "boss" || tier === "elite";
  const map = new Map<string, number>();
  for (const run of defeatRuns(runs)) {
    const enc = run.killedByEncounter;
    if (encounterTier(enc) !== tier) continue;
    if (actFilter !== "all") {
      if (run.deathActIndex == null || run.deathActIndex !== actFilter) {
        continue;
      }
    }
    const key = withAct
      ? encounterItemKey(enc, run.deathActIndex ?? -1)
      : enc;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return toSortedDeathStats(map, withAct);
}

function toSortedDeathStats(
  map: Map<string, number>,
  withAct: boolean,
): DeathStat[] {
  return [...map.entries()]
    .map(([key, count]) => {
      if (!withAct) {
        return { id: key, label: formatGameId(key), count };
      }
      const { id, actIndex } = parseEncounterItemKey(key);
      return {
        id,
        actIndex: actIndex >= 0 ? actIndex : null,
        label: formatGameId(id),
        count,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function computeLift(
  runs: RunSummary[],
  itemIds: (run: RunSummary) => string[],
  minAppearances = 5,
  labelForItem?: (itemKey: string) => string,
): LiftStat[] {
  const wins = winRuns(runs);
  const losses = lossRuns(runs);
  const winTotal = wins.length;
  const lossTotal = losses.length;
  if (winTotal === 0 && lossTotal === 0) return [];

  const winWith = new Map<string, number>();
  const lossWith = new Map<string, number>();

  for (const run of wins) {
    for (const id of itemIds(run)) {
      winWith.set(id, (winWith.get(id) ?? 0) + 1);
    }
  }
  for (const run of losses) {
    for (const id of itemIds(run)) {
      lossWith.set(id, (lossWith.get(id) ?? 0) + 1);
    }
  }

  const allIds = new Set([...winWith.keys(), ...lossWith.keys()]);
  const stats: LiftStat[] = [];

  for (const id of allIds) {
    const w = winWith.get(id) ?? 0;
    const l = lossWith.get(id) ?? 0;
    if (w + l < minAppearances) continue;
    const appearances = w + l;
    const winRate = appearances > 0 ? w / appearances : 0;
    const lossRate = appearances > 0 ? l / appearances : 0;
    const { id: bareId } = parseEncounterItemKey(id);
    stats.push({
      id: bareId,
      label: labelForItem ? labelForItem(id) : formatGameId(bareId),
      winWith: w,
      lossWith: l,
      appearances,
      winRate,
      lossRate,
      delta: liftRelativeDelta(winRate, lossRate),
    });
  }

  return stats;
}

export function topLift(
  stats: LiftStat[],
  direction: "wins" | "losses",
  limit = 25,
): LiftStat[] {
  const sorted = [...stats].sort((a, b) =>
    direction === "wins" ? b.delta - a.delta : a.delta - b.delta,
  );
  return sorted.slice(0, limit);
}

export function runsWithDeckCards(runs: RunSummary[]): number {
  return runs.filter((r) => (r.deckCards?.length ?? 0) > 0).length;
}

export function runsWithRelics(runs: RunSummary[]): number {
  return runs.filter((r) => (r.relics?.length ?? 0) > 0).length;
}

export function runsWithEliteData(runs: RunSummary[]): number {
  return runs.filter(
    (r) => (r.eliteEncounters?.length ?? r.elitesFaced?.length ?? 0) > 0,
  ).length;
}

export function runsWithBossData(runs: RunSummary[]): number {
  return runs.filter(
    (r) => (r.bossEncounters?.length ?? r.bossesFaced?.length ?? 0) > 0,
  ).length;
}

export function encounterLiftKeys(
  run: RunSummary,
  kind: "elites" | "bosses",
  actFilter: number | "all",
): string[] {
  const list =
    kind === "elites"
      ? (run.eliteEncounters ??
        (run.elitesFaced ?? []).map((id) => ({ id, actIndex: -1 })))
      : (run.bossEncounters ??
        (run.bossesFaced ?? []).map((id) => ({ id, actIndex: -1 })));
  return facedEncounterKeys(list, actFilter);
}

export function filterRunsForSkew(
  runs: RunSummary[],
  character: string,
  ascension: string,
): RunSummary[] {
  return runs.filter((r) => {
    if (character !== "all" && r.character !== character) return false;
    if (ascension !== "all" && r.ascension !== Number(ascension)) return false;
    return true;
  });
}