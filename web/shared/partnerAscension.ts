import type { RunSummary } from "../src/types";
import { isLikelySteamId, SOLO_PLAYER_ID } from "./steamIdString";
import { partnerWinRate, type CoopPartnerStat } from "./coopPartners";

export type PartnerAscCell = {
  wins: number;
  losses: number;
  total: number;
};

export type PartnerAscensionRow = {
  steamId: string;
  totals: CoopPartnerStat;
  byAscension: Map<number, PartnerAscCell>;
};

/** First Steam id + solo placeholder — ignores stale multi-id profile caches. */
export function effectiveProfileSteamIds(profilePlayerIds: string[]): string[] {
  const steam = profilePlayerIds.filter(isLikelySteamId);
  const out: string[] = [];
  if (steam.length) out.push(steam[0]!);
  if (profilePlayerIds.some((id) => id === SOLO_PLAYER_ID || id === "1")) {
    out.push(SOLO_PLAYER_ID);
  }
  return out;
}

export function sanitizeProfilePlayerIds(stored: string[]): string[] {
  const cleaned = effectiveProfileSteamIds(stored);
  return cleaned.length ? cleaned : stored.filter((id, i, a) => a.indexOf(id) === i);
}

function tallyCell(
  cell: PartnerAscCell,
  win: boolean,
): PartnerAscCell {
  return {
    total: cell.total + 1,
    wins: cell.wins + (win ? 1 : 0),
    losses: cell.losses + (win ? 0 : 1),
  };
}

export function partnerAscensionMatrix(
  runs: RunSummary[],
  profilePlayerIds: string[],
): { rows: PartnerAscensionRow[]; ascensions: number[] } {
  const profileSteam = new Set(
    effectiveProfileSteamIds(profilePlayerIds).filter(isLikelySteamId),
  );
  const rows = new Map<string, PartnerAscensionRow>();
  const ascSet = new Set<number>();

  for (const run of runs) {
    const asc = run.ascension;
    ascSet.add(asc);
    const won = run.win && !run.wasAbandoned;
    const partners = (run.otherPlayerIds ?? []).filter(
      (id) => isLikelySteamId(id) && !profileSteam.has(id),
    );

    for (const steamId of partners) {
      let row = rows.get(steamId);
      if (!row) {
        row = {
          steamId,
          totals: { steamId, runsTogether: 0, wins: 0, losses: 0 },
          byAscension: new Map(),
        };
        rows.set(steamId, row);
      }
      row.totals.runsTogether += 1;
      if (won) row.totals.wins += 1;
      else row.totals.losses += 1;

      const prev = row.byAscension.get(asc) ?? {
        wins: 0,
        losses: 0,
        total: 0,
      };
      row.byAscension.set(asc, tallyCell(prev, won));
    }
  }

  const ascensions = [...ascSet].sort((a, b) => a - b);
  const sortedRows = [...rows.values()].sort(
    (a, b) => partnerWinRate(b.totals) - partnerWinRate(a.totals),
  );
  return { rows: sortedRows, ascensions };
}

export function runsMissingPartnerIds(runs: RunSummary[]): number {
  return runs.filter(
    (r) => r.playerCount > 1 && !(r.otherPlayerIds?.length ?? 0),
  ).length;
}