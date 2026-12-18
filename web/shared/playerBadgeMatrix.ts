import type { RunBadge } from "./badges";
import type { RunSummary } from "../src/types";
import { effectiveProfileSteamIds } from "./partnerAscension";
import { isLikelySteamId } from "./steamIdString";

export type BadgeRarityCounts = {
  bronze: number;
  silver: number;
  gold: number;
  unknown: number;
};

export type PlayerBadgeMatrix = {
  playerSteamIds: string[];
  profileSteamIds: string[];
  badgeIds: string[];
  /** Co-op runs this player appears in (with party badge data). */
  playerRunCounts: Map<string, number>;
  /** playerId → badgeId → counts by rarity */
  counts: Map<string, Map<string, BadgeRarityCounts>>;
};

function emptyRarityCounts(): BadgeRarityCounts {
  return { bronze: 0, silver: 0, gold: 0, unknown: 0 };
}

function addBadgeCount(counts: BadgeRarityCounts, badge: RunBadge): void {
  const r = badge.rarity?.toLowerCase() ?? "unknown";
  if (r === "bronze") counts.bronze += 1;
  else if (r === "silver") counts.silver += 1;
  else if (r === "gold") counts.gold += 1;
  else counts.unknown += 1;
}

export function buildPlayerBadgeMatrix(
  runs: RunSummary[],
  profilePlayerIds: string[],
): PlayerBadgeMatrix {
  const profileSteamIds = effectiveProfileSteamIds(profilePlayerIds).filter(
    isLikelySteamId,
  );
  const profileSet = new Set(profileSteamIds);
  const playerSet = new Set<string>();
  const badgeSet = new Set<string>();
  const counts = new Map<string, Map<string, BadgeRarityCounts>>();
  const playerRunCounts = new Map<string, number>();

  for (const run of runs) {
    const party = run.partyBadges;
    if (!party || Object.keys(party).length === 0) continue;
    for (const [playerId, badges] of Object.entries(party)) {
      if (!isLikelySteamId(playerId)) continue;
      playerSet.add(playerId);
      playerRunCounts.set(playerId, (playerRunCounts.get(playerId) ?? 0) + 1);
      let row = counts.get(playerId);
      if (!row) {
        row = new Map();
        counts.set(playerId, row);
      }
      for (const b of badges) {
        badgeSet.add(b.id);
        let cell = row.get(b.id);
        if (!cell) {
          cell = emptyRarityCounts();
          row.set(b.id, cell);
        }
        addBadgeCount(cell, b);
      }
    }
  }

  const playerSteamIds = [...playerSet].sort((a, b) => {
    const aProfile = profileSet.has(a) ? 0 : 1;
    const bProfile = profileSet.has(b) ? 0 : 1;
    if (aProfile !== bProfile) return aProfile - bProfile;
    return a.localeCompare(b);
  });

  const badgeTotals = new Map<string, number>();
  for (const badgeId of badgeSet) {
    let n = 0;
    for (const row of counts.values()) {
      n += badgeTotal(row.get(badgeId));
    }
    badgeTotals.set(badgeId, n);
  }
  const badgeIds = [...badgeSet].sort(
    (a, b) => (badgeTotals.get(b) ?? 0) - (badgeTotals.get(a) ?? 0),
  );

  return {
    playerSteamIds,
    profileSteamIds,
    badgeIds,
    playerRunCounts,
    counts,
  };
}

function badgeTotal(counts: BadgeRarityCounts | undefined): number {
  if (!counts) return 0;
  return counts.bronze + counts.silver + counts.gold + counts.unknown;
}

export function playerBadgeRarityCounts(
  matrix: PlayerBadgeMatrix,
  playerId: string,
  badgeId: string,
): BadgeRarityCounts {
  return matrix.counts.get(playerId)?.get(badgeId) ?? emptyRarityCounts();
}

export function playerBadgeCount(
  matrix: PlayerBadgeMatrix,
  playerId: string,
  badgeId: string,
): number {
  return badgeTotal(
    matrix.counts.get(playerId)?.get(badgeId),
  );
}

export function playerCoopRunCount(
  matrix: PlayerBadgeMatrix,
  playerId: string,
): number {
  return matrix.playerRunCounts.get(playerId) ?? 0;
}

export function badgeRate(count: number, runs: number): number {
  if (runs <= 0) return 0;
  const raw = count / runs;
  return Math.round(raw * 100) / 100;
}