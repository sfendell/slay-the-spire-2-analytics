import type { CellStats, Filters, RunSummary } from "./types";

function titleCasePhrase(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatCharacter(id: string): string {
  const core = id.replace(/^CHARACTER\./, "").replaceAll("_", " ");
  return titleCasePhrase(core);
}

export function formatMode(mode: string): string {
  return mode.charAt(0).toUpperCase() + mode.slice(1);
}

/** Game modes left off when resetting sidebar filters or loading new data. */
export const DEFAULT_EXCLUDED_GAME_MODES = new Set([
  "daily",
  "blitz",
  "custom",
]);

export function defaultGameModesFromRuns(runs: RunSummary[]): Set<string> {
  const modes = new Set(runs.map((r) => r.gameMode));
  for (const excluded of DEFAULT_EXCLUDED_GAME_MODES) modes.delete(excluded);
  if (modes.size === 0) modes.add("standard");
  return modes;
}

export function formatGameId(id: string): string {
  if (id === "NONE.NONE") return "—";
  const dot = id.lastIndexOf(".");
  let core = dot >= 0 ? id.slice(dot + 1) : id;
  core = core.replace(/_(BOSS|ELITE|NORMAL|WEAK)$/i, "");
  return titleCasePhrase(core.replaceAll("_", " "));
}

export function formatRunDate(startTime: number | null): string {
  if (startTime == null) return "Unknown date";
  return new Date(startTime * 1000).toLocaleString();
}

export function formatDuration(seconds: number | null): string {
  if (seconds == null || seconds <= 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function outcomeLabel(run: RunSummary): string {
  if (run.wasAbandoned) return "Abandoned";
  if (run.win) return "Win";
  return "Loss";
}

export function outcomeTone(run: RunSummary): "win" | "loss" | "muted" {
  if (run.wasAbandoned) return "muted";
  if (run.win) return "win";
  return "loss";
}

export function runsForCell(
  runs: RunSummary[],
  character: string,
  ascension: number,
): RunSummary[] {
  return runs
    .filter((r) => r.character === character && r.ascension === ascension)
    .sort((a, b) => (b.startTime ?? 0) - (a.startTime ?? 0));
}

export function formatPct(wins: number, total: number): string {
  if (total === 0) return "—";
  return `${Math.round((wins / total) * 100)}%`;
}

export function runMatchesFilters(run: RunSummary, f: Filters): boolean {
  if (!f.gameModes.has(run.gameMode)) return false;
  if (run.isCustomGame && !f.gameModes.has("custom")) return false;
  if (!f.characters.has(run.character)) return false;
  if (run.ascension < f.minAscension || run.ascension > f.maxAscension) {
    return false;
  }
  if (!f.includeMultiplayer && run.playerCount > 1) return false;
  if (!f.buildIds.has(run.buildId)) return false;

  if (f.outcome === "wins" && !run.win) return false;
  if (f.outcome === "losses" && run.win) return false;
  if (f.outcome === "abandoned" && !run.wasAbandoned) return false;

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
      map.set(key(c, a), { wins: 0, losses: 0, total: 0 });
    }
  }

  for (const run of runs) {
    if (!characters.includes(run.character)) continue;
    if (!ascensions.includes(run.ascension)) continue;
    const cell = map.get(key(run.character, run.ascension));
    if (!cell) continue;
    cell.total += 1;
    if (run.win && !run.wasAbandoned) cell.wins += 1;
    else cell.losses += 1;
  }

  return map;
}

export function emptyCell(): CellStats {
  return { wins: 0, losses: 0, total: 0 };
}