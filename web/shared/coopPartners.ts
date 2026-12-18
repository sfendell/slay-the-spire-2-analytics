import type { RunSummary } from "../src/types";
import { effectiveProfileSteamIds } from "./partnerAscension";
import { isLikelySteamId } from "./steamIdString";

export type CoopPartnerStat = {
  steamId: string;
  runsTogether: number;
  wins: number;
  losses: number;
};

export function partnerWinRate(p: CoopPartnerStat): number {
  const n = p.wins + p.losses;
  return n > 0 ? p.wins / n : 0;
}

const DEFAULT_MIN_PARTNER_RUNS = 2;

export function partnersRankedByWinRate(
  partners: CoopPartnerStat[],
  minRuns = DEFAULT_MIN_PARTNER_RUNS,
): CoopPartnerStat[] {
  return partners
    .filter((p) => p.runsTogether >= minRuns)
    .sort((a, b) => partnerWinRate(b) - partnerWinRate(a));
}

export function bestAndWorstPartners(
  partners: CoopPartnerStat[],
  minRuns = DEFAULT_MIN_PARTNER_RUNS,
): { best: CoopPartnerStat | null; worst: CoopPartnerStat | null } {
  const ranked = partnersRankedByWinRate(partners, minRuns);
  if (!ranked.length) return { best: null, worst: null };
  const best = ranked[0]!;
  const worst = ranked[ranked.length - 1]!;
  if (best.steamId === worst.steamId) return { best, worst: null };
  return { best, worst };
}

export function coopPartnerStats(
  runs: RunSummary[],
  profilePlayerIds: string[],
): CoopPartnerStat[] {
  const profileSteam = new Set(
    effectiveProfileSteamIds(profilePlayerIds).filter(isLikelySteamId),
  );
  const map = new Map<string, CoopPartnerStat>();

  for (const run of runs) {
    for (const steamId of run.otherPlayerIds ?? []) {
      if (profileSteam.has(steamId)) continue;
      let row = map.get(steamId);
      if (!row) {
        row = { steamId, runsTogether: 0, wins: 0, losses: 0 };
        map.set(steamId, row);
      }
      row.runsTogether += 1;
      if (run.win && !run.wasAbandoned) row.wins += 1;
      else row.losses += 1;
    }
  }

  return [...map.values()].sort((a, b) => b.runsTogether - a.runsTogether);
}

export function uniqueCoopSteamIds(
  runs: RunSummary[],
  profilePlayerIds: string[],
): string[] {
  const profileSteam = new Set(
    effectiveProfileSteamIds(profilePlayerIds).filter(isLikelySteamId),
  );
  const ids = new Set<string>();
  for (const id of effectiveProfileSteamIds(profilePlayerIds)) {
    if (isLikelySteamId(id)) ids.add(id);
  }
  for (const run of runs) {
    for (const id of run.otherPlayerIds ?? []) {
      if (isLikelySteamId(id) && !profileSteam.has(id)) ids.add(id);
    }
  }
  return [...ids].sort();
}