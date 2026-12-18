import { useCallback, useEffect, useMemo, useState } from "react";
import { mergeRuns } from "../shared/parseRun";
import { sanitizeProfilePlayerIds } from "../shared/partnerAscension";
import type { CellSelection, Filters, RunSummary, RunsPayload } from "./types";
import { Drilldown } from "./Drilldown";
import { Insights } from "./Insights";
import { MultiplayerStats } from "./MultiplayerStats";
import { UploadPanel } from "./UploadPanel";
import {
  clearStoredRuns,
  loadStoredPayload,
  saveRunsToStorage,
} from "./storage";
import { parseUploadedFiles } from "./upload";
import {
  aggregateMatrix,
  defaultGameModesFromRuns,
  formatCharacter,
  formatMode,
  formatPct,
  runMatchesFilters,
  runsForCell,
} from "./utils";

const CHARACTER_ORDER = [
  "CHARACTER.IRONCLAD",
  "CHARACTER.SILENT",
  "CHARACTER.DEFECT",
  "CHARACTER.NECROBINDER",
  "CHARACTER.REGENT",
  "CHARACTER.FOOL",
];

function defaultFilters(runs: RunSummary[]): Filters {
  const gameModes = defaultGameModesFromRuns(runs);
  const characters = new Set(
    CHARACTER_ORDER.filter((c) => runs.some((r) => r.character === c)),
  );
  for (const r of runs) {
    if (!CHARACTER_ORDER.includes(r.character)) characters.add(r.character);
  }
  const buildIds = new Set(runs.map((r) => r.buildId));
  const asc = runs.map((r) => r.ascension);
  const minA = asc.length ? Math.min(...asc) : 0;
  const maxA = asc.length ? Math.max(...asc) : 10;

  return {
    gameModes,
    characters,
    minAscension: minA,
    maxAscension: maxA,
    includeMultiplayer: false,
    outcome: "all",
    dateFrom: "",
    dateTo: "",
    buildIds,
    searchSeed: "",
  };
}

function emptyPayload(): RunsPayload {
  return {
    loadedAt: new Date().toISOString(),
    source: "No runs loaded",
    profilePlayerIds: [],
    steamId: null,
    runs: [],
  };
}

function toggleInSet(set: Set<string>, value: string, on: boolean): Set<string> {
  const next = new Set(set);
  if (on) next.add(value);
  else next.delete(value);
  return next;
}

export function App() {
  const [payload, setPayload] = useState<RunsPayload | null>(null);
  const [filters, setFilters] = useState<Filters | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [cellSelection, setCellSelection] = useState<CellSelection | null>(
    null,
  );
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [view, setView] = useState<"matrix" | "insights" | "multiplayer">(
    "matrix",
  );

  const applyPayload = useCallback((next: RunsPayload, resetFilters: boolean) => {
    const profilePlayerIds = sanitizeProfilePlayerIds(
      next.profilePlayerIds ?? [],
    );
    const normalized = { ...next, profilePlayerIds };
    setPayload(normalized);
    setFilters((prev) =>
      resetFilters || !prev ? defaultFilters(normalized.runs) : prev,
    );
    saveRunsToStorage(normalized.runs, profilePlayerIds);
  }, []);

  const loadFromDisk = useCallback(async (reload = false) => {
    try {
      if (reload) setReloading(true);
      const url = reload ? "/api/reload" : "/api/runs";
      const res = await fetch(url, reload ? { method: "POST" } : undefined);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as RunsPayload & { historyPath?: string };
      const normalized: RunsPayload = {
        ...data,
        profilePlayerIds: sanitizeProfilePlayerIds(data.profilePlayerIds ?? []),
        source: data.source ?? data.historyPath ?? "Local saves",
      };
      applyPayload(normalized, reload);
      setUploadMsg(null);
    } catch {
      setUploadMsg("Could not read local saves (dev server only).");
    } finally {
      setReloading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    const stored = loadStoredPayload();
    if (stored?.runs.length) {
      applyPayload(stored, true);
      setLoading(false);
      return;
    }
  if (import.meta.env.DEV) {
      void loadFromDisk().finally(() => setLoading(false));
    } else {
      setPayload(emptyPayload());
      setFilters(defaultFilters([]));
      setLoading(false);
    }
  }, [applyPayload, loadFromDisk]);

  const handleUpload = useCallback(
    async (files: FileList | File[]) => {
      setUploadBusy(true);
      setUploadMsg(null);
      try {
        const base = payload ?? emptyPayload();
        const { runs: parsed, skipped, profilePlayerIds } =
          await parseUploadedFiles(files, {
            profilePlayerIds: base.profilePlayerIds,
          });
        if (!parsed.length) {
          setUploadMsg(
            skipped
              ? "No valid .run files found in that selection."
              : "No runs parsed.",
          );
          return;
        }
        const merged = mergeRuns(base.runs, parsed);
        const next: RunsPayload = {
          loadedAt: new Date().toISOString(),
          source: `Uploaded ${parsed.length} run file(s)`,
          profilePlayerIds,
          steamId:
            profilePlayerIds.find(
              (id) => id.length >= 16 && /^\d+$/.test(id),
            ) ?? null,
          runs: merged,
        };
        applyPayload(next, base.runs.length === 0);
        setUploadMsg(
          `Added ${parsed.length} run(s) · ${merged.length} total` +
            (skipped ? ` · skipped ${skipped} non-run file(s)` : ""),
        );
      } catch (e) {
        setUploadMsg(
          e instanceof Error ? e.message : "Upload failed while parsing.",
        );
      } finally {
        setUploadBusy(false);
      }
    },
    [applyPayload, payload],
  );

  const clearAll = () => {
    clearStoredRuns();
    const empty = emptyPayload();
    setPayload(empty);
    setFilters(defaultFilters([]));
    setUploadMsg("Cleared saved runs in this browser.");
  };

  const filtered = useMemo(() => {
    if (!payload || !filters) return [];
    return payload.runs.filter((r) => runMatchesFilters(r, filters));
  }, [payload, filters]);

  const multiplayerRuns = useMemo(() => {
    if (!payload || !filters) return [];
    const mpFilters: Filters = {
      ...filters,
      includeMultiplayer: true,
      minAscension: 0,
      maxAscension: 20,
    };
    return payload.runs.filter(
      (r) => (r.playerCount ?? 0) > 1 && runMatchesFilters(r, mpFilters),
    );
  }, [payload, filters]);

  const summary = useMemo(() => {
    let wins = 0;
    let losses = 0;
    for (const r of filtered) {
      if (r.win && !r.wasAbandoned) wins += 1;
      else losses += 1;
    }
    return { wins, losses, total: filtered.length };
  }, [filtered]);

  const characters = useMemo(() => {
    if (!filters) return [];
    const selected = [...filters.characters];
    selected.sort((a, b) => {
      const ia = CHARACTER_ORDER.indexOf(a);
      const ib = CHARACTER_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return selected;
  }, [filters]);

  const ascensions = useMemo(() => {
    if (!filters) return [];
    const list: number[] = [];
    for (let a = filters.minAscension; a <= filters.maxAscension; a += 1) {
      list.push(a);
    }
    return list;
  }, [filters]);

  const matrix = useMemo(
    () => aggregateMatrix(filtered, characters, ascensions),
    [filtered, characters, ascensions],
  );

  const drilldownRuns = useMemo(() => {
    if (!cellSelection) return [];
    return runsForCell(
      filtered,
      cellSelection.character,
      cellSelection.ascension,
    );
  }, [filtered, cellSelection]);

  useEffect(() => {
    if (!cellSelection) return;
    const stillVisible = drilldownRuns.some((r) => r.id === selectedRunId);
    if (!stillVisible) setSelectedRunId(drilldownRuns[0]?.id ?? null);
  }, [cellSelection, drilldownRuns, selectedRunId]);

  const openCell = (character: string, ascension: number, total: number) => {
    if (total === 0) return;
    const next = { character, ascension };
    setCellSelection(next);
    const list = runsForCell(filtered, character, ascension);
    setSelectedRunId(list[0]?.id ?? null);
  };

  if (loading || !payload || !filters) {
    return (
      <div className="page center">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  const allModes = [...new Set(payload.runs.map((r) => r.gameMode))].sort();
  const allBuilds = [...new Set(payload.runs.map((r) => r.buildId))].sort();
  const allChars = [
    ...new Set([
      ...CHARACTER_ORDER.filter((c) =>
        payload.runs.some((r) => r.character === c),
      ),
      ...payload.runs.map((r) => r.character),
    ]),
  ].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div className="page">
      <header className="hero">
        <div>
          <h1>Slay the Spire 2</h1>
          <p className="tagline">Win / loss by character & ascension</p>
        </div>
        <div className="hero-actions">
          <UploadPanel
            onFiles={handleUpload}
            busy={uploadBusy}
            message={uploadMsg}
          />
          {import.meta.env.DEV && (
            <button
              type="button"
              className="ghost"
              disabled={reloading}
              onClick={() => void loadFromDisk(true)}
            >
              {reloading ? "Refreshing…" : "Reload local saves"}
            </button>
          )}
          {payload.runs.length > 0 && (
            <button type="button" className="ghost" onClick={clearAll}>
              Clear browser data
            </button>
          )}
          <span className="meta" title={payload.source}>
            {summary.total} runs · {payload.source}
          </span>
        </div>
      </header>

      {payload.runs.length === 0 ? (
        <p className="panel hint center-msg">
          Upload your run history above to see the record matrix.
        </p>
      ) : (
        <>
          <StatsStrip summary={summary} />

          <div className="view-tabs">
            <button
              type="button"
              className={view === "matrix" ? "tab on" : "tab"}
              onClick={() => setView("matrix")}
            >
              Record matrix
            </button>
            <button
              type="button"
              className={view === "insights" ? "tab on" : "tab"}
              onClick={() => setView("insights")}
            >
              Insights
            </button>
            <button
              type="button"
              className={view === "multiplayer" ? "tab on" : "tab"}
              onClick={() => setView("multiplayer")}
            >
              Multiplayer statistics
            </button>
          </div>

          <div className="layout">
            <aside className="filters panel">
              <h2>Filters</h2>

              <label className="field">
                <span>Outcome</span>
                <select
                  value={filters.outcome}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      outcome: e.target.value as Filters["outcome"],
                    })
                  }
                >
              <option value="all">All runs</option>
              <option value="wins">Wins only</option>
              <option value="losses">Losses only (includes abandoned)</option>
              <option value="abandoned">Abandoned only</option>
            </select>
          </label>

              <div className="field">
                <span>Ascension range</span>
                <div className="range-row">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={filters.minAscension}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        minAscension: Math.min(
                          Number(e.target.value),
                          filters.maxAscension,
                        ),
                      })
                    }
                  />
                  <span>to</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={filters.maxAscension}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        maxAscension: Math.max(
                          Number(e.target.value),
                          filters.minAscension,
                        ),
                      })
                    }
                  />
                </div>
              </div>

          <label className="check field toggles">
            <input
              type="checkbox"
              checked={filters.includeMultiplayer}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  includeMultiplayer: e.target.checked,
                })
              }
            />
            Include multiplayer runs
          </label>

              <div className="field">
                <span>Date range (optional)</span>
                <div className="range-row">
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) =>
                      setFilters({ ...filters, dateFrom: e.target.value })
                    }
                  />
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) =>
                      setFilters({ ...filters, dateTo: e.target.value })
                    }
                  />
                </div>
              </div>

              <label className="field">
                <span>Seed contains</span>
                <input
                  type="search"
                  placeholder="Filter by seed substring…"
                  value={filters.searchSeed}
                  onChange={(e) =>
                    setFilters({ ...filters, searchSeed: e.target.value })
                  }
                />
              </label>

              <ChipGroup
                title="Game mode"
                items={allModes}
                format={formatMode}
                selected={filters.gameModes}
                onChange={(next) => setFilters({ ...filters, gameModes: next })}
              />

              <ChipGroup
                title="Character"
                items={allChars}
                format={formatCharacter}
                selected={filters.characters}
                onChange={(next) => setFilters({ ...filters, characters: next })}
              />

              <ChipGroup
                title="Build"
                items={allBuilds}
                format={(b) => b}
                selected={filters.buildIds}
                onChange={(next) => setFilters({ ...filters, buildIds: next })}
              />

              <button
                type="button"
                className="linkish"
                onClick={() => setFilters(defaultFilters(payload.runs))}
              >
                Reset all filters
              </button>
            </aside>

            <div className="main-stack">
            {view === "insights" ? (
              <Insights runs={filtered} />
            ) : view === "multiplayer" ? (
              <MultiplayerStats
                runs={multiplayerRuns}
                profilePlayerIds={payload.profilePlayerIds}
              />
            ) : (
              <>
            <main className="panel matrix-wrap">
              <h2>Record matrix</h2>
              <p className="hint">
                Each cell shows wins–losses (abandoned = loss). Click a cell to
                list matching runs and open one for details.
              </p>
              <div className="matrix-scroll">
                <table className="matrix">
                  <thead>
                    <tr>
                      <th>Character</th>
                      {ascensions.map((a) => (
                        <th key={a}>A{a}</th>
                      ))}
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {characters.map((char) => {
                      let tW = 0;
                      let tL = 0;
                      return (
                        <tr key={char}>
                          <th scope="row">{formatCharacter(char)}</th>
                          {ascensions.map((a) => {
                            const cell = matrix.get(`${char}|${a}`) ?? {
                              wins: 0,
                              losses: 0,
                              total: 0,
                            };
                            tW += cell.wins;
                            tL += cell.losses;
                            const selected =
                              cellSelection?.character === char &&
                              cellSelection.ascension === a;
                            return (
                              <td key={a} className={selected ? "td-selected" : ""}>
                                <Cell
                                  cell={cell}
                                  selected={selected}
                                  onClick={() => openCell(char, a, cell.total)}
                                />
                              </td>
                            );
                          })}
                          <td className="total-cell">
                            <Cell
                              cell={{
                                wins: tW,
                                losses: tL,
                                total: tW + tL,
                              }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </main>

              {cellSelection && (
                <Drilldown
                  selection={cellSelection}
                  runs={drilldownRuns}
                  selectedRunId={selectedRunId}
                  onSelectRun={setSelectedRunId}
                  onClose={() => {
                    setCellSelection(null);
                    setSelectedRunId(null);
                  }}
                />
              )}
              </>
            )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Cell({
  cell,
  selected,
  onClick,
}: {
  cell: { wins: number; losses: number; total: number };
  selected?: boolean;
  onClick?: () => void;
}) {
  const decided = cell.wins + cell.losses;
  const rate = decided > 0 ? cell.wins / decided : 0;
  const body = (
    <>
      <div className="cell-nums">
        <span className="w">{cell.wins}</span>
        <span className="sep">–</span>
        <span className="l">{cell.losses}</span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${rate * 100}%` }} />
      </div>
      <div className="cell-pct">{formatPct(cell.wins, decided)}</div>
    </>
  );

  if (cell.total === 0) {
    return <div className="cell cell-empty-wrap">—</div>;
  }

  if (!onClick) {
    return (
      <div className="cell" title={`${cell.wins}W / ${cell.losses}L`}>
        {body}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`cell cell-btn ${selected ? "cell-selected" : ""}`}
      title={`${cell.wins}W / ${cell.losses}L — view runs`}
      onClick={onClick}
    >
      {body}
    </button>
  );
}

function StatsStrip({
  summary,
}: {
  summary: { wins: number; losses: number; total: number };
}) {
  const decided = summary.wins + summary.losses;
  const rate = decided > 0 ? Math.round((summary.wins / decided) * 100) : 0;
  return (
    <div className="stats-strip stats-strip-3">
      <Stat label="Wins" value={String(summary.wins)} tone="win" />
      <Stat label="Losses" value={String(summary.losses)} tone="loss" />
      <Stat label="Win rate" value={decided ? `${rate}%` : "—"} tone="accent" />
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "win" | "loss" | "muted" | "accent";
}) {
  return (
    <div className={`stat stat-${tone}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

function ChipGroup({
  title,
  items,
  format,
  selected,
  onChange,
}: {
  title: string;
  items: string[];
  format: (s: string) => string;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const allOn = items.every((i) => selected.has(i));
  return (
    <div className="field chip-group">
      <div className="chip-head">
        <span>{title}</span>
        <button
          type="button"
          className="linkish small"
          onClick={() => onChange(allOn ? new Set() : new Set(items))}
        >
          {allOn ? "Clear" : "All"}
        </button>
      </div>
      <div className="chips">
        {items.map((item) => {
          const on = selected.has(item);
          return (
            <button
              key={item}
              type="button"
              className={`chip ${on ? "on" : ""}`}
              onClick={() => onChange(toggleInSet(selected, item, !on))}
            >
              {format(item)}
            </button>
          );
        })}
      </div>
    </div>
  );
}