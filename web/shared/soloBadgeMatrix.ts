import type { RunBadge } from "./badges";
import type { RunSummary } from "../src/types";
import type { BadgeRarityCounts } from "./playerBadgeMatrix";
import { badgeRate } from "./playerBadgeMatrix";

export type BadgeMatrixMode = "count" | "proportion";

export type SoloBadgeMatrix = {
  runCount: number;
  badgeIds: string[];
  counts: Map<string, BadgeRarityCounts>;
};

export const SOLO_BADGE_TIERS = ["bronze", "silver", "gold"] as const;
export type SoloBadgeTier = (typeof SOLO_BADGE_TIERS)[number];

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

export function buildSoloBadgeMatrix(runs: RunSummary[]): SoloBadgeMatrix {
  const counts = new Map<string, BadgeRarityCounts>();
  const badgeSet = new Set<string>();

  for (const run of runs) {
    for (const b of run.runBadges ?? []) {
      badgeSet.add(b.id);
      let cell = counts.get(b.id);
      if (!cell) {
        cell = emptyRarityCounts();
        counts.set(b.id, cell);
      }
      addBadgeCount(cell, b);
    }
  }

  const badgeTotals = new Map<string, number>();
  for (const badgeId of badgeSet) {
    let n = 0;
    const c = counts.get(badgeId);
    if (c) n = c.bronze + c.silver + c.gold + c.unknown;
    badgeTotals.set(badgeId, n);
  }
  const badgeIds = [...badgeSet].sort(
    (a, b) => (badgeTotals.get(b) ?? 0) - (badgeTotals.get(a) ?? 0),
  );

  return { runCount: runs.length, badgeIds, counts };
}

export function soloBadgeTierCount(
  matrix: SoloBadgeMatrix,
  badgeId: string,
  tier: SoloBadgeTier,
): number {
  const c = matrix.counts.get(badgeId) ?? emptyRarityCounts();
  if (tier === "bronze") return c.bronze + c.unknown;
  return c[tier];
}

export function formatBadgeMatrixValue(
  count: number,
  mode: BadgeMatrixMode,
  runCount: number,
): string {
  if (mode === "count") return String(count);
  return badgeRate(count, runCount).toFixed(2);
}