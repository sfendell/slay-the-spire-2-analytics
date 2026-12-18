import type { RunSummary } from "../src/types";
import { effectiveProfileSteamIds } from "./partnerAscension";
import { partnerWinRate, type CoopPartnerStat } from "./coopPartners";
import { isLikelySteamId } from "./steamIdString";

export type PartyAscCell = {
  wins: number;
  losses: number;
  total: number;
};

export type PartyCombinationRow = {
  /** Sorted partner Steam ids, joined with `|`. */
  combinationKey: string;
  partnerSteamIds: string[];
  totals: CoopPartnerStat;
  byAscension: Map<number, PartyAscCell>;
};

function profileSteamSet(profilePlayerIds: string[]): Set<string> {
  return new Set(
    effectiveProfileSteamIds(profilePlayerIds).filter(isLikelySteamId),
  );
}

export function partyPartnerSteamIds(
  run: RunSummary,
  profilePlayerIds: string[],
): string[] {
  const profileSteam = profileSteamSet(profilePlayerIds);
  return [...(run.otherPlayerIds ?? [])]
    .filter((id) => isLikelySteamId(id) && !profileSteam.has(id))
    .sort();
}

export function partyCombinationKey(partnerSteamIds: string[]): string {
  return [...partnerSteamIds].sort().join("|");
}

export function parsePartyCombinationKey(key: string): string[] {
  if (!key) return [];
  return key.split("|").filter(Boolean);
}

function tally(cell: PartyAscCell, won: boolean): PartyAscCell {
  return {
    total: cell.total + 1,
    wins: cell.wins + (won ? 1 : 0),
    losses: cell.losses + (won ? 0 : 1),
  };
}

export function partyCombinationMatrix(
  runs: RunSummary[],
  profilePlayerIds: string[],
  playerCount: 2 | 3 | 4,
): { rows: PartyCombinationRow[]; ascensions: number[] } {
  const rows = new Map<string, PartyCombinationRow>();
  const ascSet = new Set<number>();

  for (const run of runs) {
    if ((run.playerCount ?? 0) !== playerCount) continue;
    const partners = partyPartnerSteamIds(run, profilePlayerIds);
    if (partners.length !== playerCount - 1) continue;

    const combinationKey = partyCombinationKey(partners);
    const asc = run.ascension;
    ascSet.add(asc);
    const won = Boolean(run.win && !run.wasAbandoned);

    let row = rows.get(combinationKey);
    if (!row) {
      row = {
        combinationKey,
        partnerSteamIds: partners,
        totals: {
          steamId: combinationKey,
          runsTogether: 0,
          wins: 0,
          losses: 0,
        },
        byAscension: new Map(),
      };
      rows.set(combinationKey, row);
    }

    row.totals.runsTogether += 1;
    if (won) row.totals.wins += 1;
    else row.totals.losses += 1;

    const prev = row.byAscension.get(asc) ?? { wins: 0, losses: 0, total: 0 };
    row.byAscension.set(asc, tally(prev, won));
  }

  const ascensions = [...ascSet].sort((a, b) => a - b);
  const sortedRows = [...rows.values()].sort(
    (a, b) =>
      b.totals.runsTogether - a.totals.runsTogether ||
      partnerWinRate(b.totals) - partnerWinRate(a.totals),
  );
  return { rows: sortedRows, ascensions };
}

export function runsForPartySelection(
  runs: RunSummary[],
  profilePlayerIds: string[],
  playerCount: 2 | 3 | 4,
  combinationKey: string,
  ascension: number | "all",
): RunSummary[] {
  return runs
    .filter((run) => {
      if ((run.playerCount ?? 0) !== playerCount) return false;
      if (partyCombinationKey(partyPartnerSteamIds(run, profilePlayerIds)) !== combinationKey) {
        return false;
      }
      if (ascension !== "all" && run.ascension !== ascension) return false;
      return true;
    })
    .sort((a, b) => (b.startTime ?? 0) - (a.startTime ?? 0));
}