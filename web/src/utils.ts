import type { CellStats, Filters, RunSummary } from "./types";

export function formatCharacter(id: string): string {
  return id.replace(/^CHARACTER\./, "").replaceAll("_", " ");
}

export function formatMode(mode: string): string {
  return mode.charAt(0).toUpperCase() + mode.slice(1);
}

export function formatPct(wins: number, total: number): string {
  if (total === 0) return "—";
  return `${Math.round((wins / total) * 100)}%`;
}

export function runMatchesFilters(run: RunSummary, f: Filters): boolean {
  if (!f.gameModes.has(run.gameMode)) return false;
  if (!f.characters.has(run.character)) return false;
  if (run.ascension < f.minAscension || run.ascension > f.maxAscension) {
    return false;
  }
  if (!f.includeAbandoned && run.wasAbandoned) return false;
  if (!f.includeMultiplayer && run.playerCount > 1) return false;
  if (!f.buildIds.has(run.buildId)) return false;

  if (f.outcome === "wins" && !run.win) return false;
  if (f.outcome === "losses" && run.win) return false;

  if (f.dateFrom) {
    const from = new Date(f.dateFrom).getTime() / 1000;
    if ((run.startTime ?? 0) < from) return false;
  }
  if (f.dateTo) {
    const to = new Date(f.dateTo).getTime() / 1000 + 86400;
    if ((run.startTime ?? 0) > to) return false;
  }

  if (f.searchSeed.trim()) {
    const q = f.searchSeed.trim().toLowerCase();
    if (!run.seed?.toLowerCase().includes(q)) return false;
  }

  return true;
}

export function aggregateMatrix(
  runs: RunSummary[],
  characters: string[],
  ascensions: number[],
): Map<string, CellStats> {
  const map = new Map<string, CellStats>();
  const key = (c: string, a: number) => `${c}|${a}`;

  for (const c of characters) {
    for (const a of ascensions) {
      map.set(key(c, a), { wins: 0, losses: 0, abandoned: 0, total: 0 });
    }
  }

  for (const run of runs) {
    if (!characters.includes(run.character)) continue;
    if (!ascensions.includes(run.ascension)) continue;
    const cell = map.get(key(run.character, run.ascension));
    if (!cell) continue;
    cell.total += 1;
    if (run.wasAbandoned) cell.abandoned += 1;
    else if (run.win) cell.wins += 1;
    else cell.losses += 1;
  }

  return map;
}

export function emptyCell(): CellStats {
  return { wins: 0, losses: 0, abandoned: 0, total: 0 };
}