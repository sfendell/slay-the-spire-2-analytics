import { useEffect, useMemo, useState } from "react";
import { formatBadgeLabel } from "../shared/badges";
import { uniqueCoopSteamIds } from "../shared/coopPartners";
import {
  partyCombinationMatrix,
  parsePartyCombinationKey,
  runsForPartySelection,
} from "../shared/partyCombination";
import { badgeHasRarityTiers } from "../shared/badgeLocalization";
import {
  badgeRate,
  buildPlayerBadgeMatrix,
  playerBadgeRarityCounts,
  playerCoopRunCount,
  type BadgeRarityCounts,
} from "../shared/playerBadgeMatrix";
import {
  formatBadgeMatrixValue,
  type BadgeMatrixMode,
} from "../shared/soloBadgeMatrix";
import {
  runsMissingPartnerIds,
  sanitizeProfilePlayerIds,
} from "../shared/partnerAscension";
import {
  steamDisplayName,
  steamProfileUrl,
} from "../shared/steamDisplayNames";
import type { SteamIdNameMap } from "../shared/steamDisplayNames";
import type { RunSummary } from "./types";
import { CompactRunSummary } from "./CompactRunSummary";
import { Drilldown } from "./Drilldown";
import { BadgeMatrixModeToggle } from "./BadgeMatrixModeToggle";
import { BadgeTooltip } from "./BadgeTooltip";
import { GameIcon } from "./GameIcon";
import { coopBadgeIconUrl } from "./gameIcons";
import { MatrixCell } from "./MatrixCell";
import {
  readCachedSteamDisplayNames,
  resolveSteamDisplayNames,
} from "./steamNames";

type MultiplayerStatsProps = {
  runs: RunSummary[];
  profilePlayerIds: string[];
};

type PartyCellSelection = {
  playerCount: 2 | 3 | 4;
  combinationKey: string;
  ascension: number | "all";
};

const PARTY_SIZES = [2, 3, 4] as const;

export function MultiplayerStats({
  runs,
  profilePlayerIds: rawProfileIds,
}: MultiplayerStatsProps) {
  const profilePlayerIds = useMemo(
    () => sanitizeProfilePlayerIds(rawProfileIds),
    [rawProfileIds],
  );

  const [steamNames, setSteamNames] = useState<SteamIdNameMap>(() =>
    readCachedSteamDisplayNames(),
  );
  const [cellSelection, setCellSelection] = useState<PartyCellSelection | null>(
    null,
  );
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [badgeMatrixMode, setBadgeMatrixMode] = useState<BadgeMatrixMode>(
    "count",
  );

  const steamIdsToResolve = useMemo(
    () => uniqueCoopSteamIds(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  useEffect(() => {
    if (!steamIdsToResolve.length) return;
    void resolveSteamDisplayNames(steamIdsToResolve).then(setSteamNames);
  }, [steamIdsToResolve]);

  const missingPartnerIds = useMemo(() => runsMissingPartnerIds(runs), [runs]);

  const badgeMatrix = useMemo(
    () => buildPlayerBadgeMatrix(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  const summary = useMemo(() => {
    let wins = 0;
    let losses = 0;
    for (const r of runs) {
      if (r.win && !r.wasAbandoned) wins += 1;
      else losses += 1;
    }
    return { wins, losses };
  }, [runs]);

  const drilldownRuns = useMemo(() => {
    if (!cellSelection) return [];
    return runsForPartySelection(
      runs,
      profilePlayerIds,
      cellSelection.playerCount,
      cellSelection.combinationKey,
      cellSelection.ascension,
    );
  }, [runs, profilePlayerIds, cellSelection]);

  useEffect(() => {
    if (!cellSelection) return;
    const stillVisible = drilldownRuns.some((r) => r.id === selectedRunId);
    if (!stillVisible) setSelectedRunId(drilldownRuns[0]?.id ?? null);
  }, [cellSelection, drilldownRuns, selectedRunId]);

  const drilldownHeading = useMemo(() => {
    if (!cellSelection) return "";
    const partners = formatPartyLabel(
      parsePartyCombinationKey(cellSelection.combinationKey),
      steamNames,
    );
    const asc =
      cellSelection.ascension === "all"
        ? "all ascensions"
        : `ascension ${cellSelection.ascension}`;
    return `${cellSelection.playerCount}-player · ${partners} · ${asc}`;
  }, [cellSelection, steamNames]);

  if (runs.length === 0) {
    return (
      <main className="panel mp-page">
        <h2>Multiplayer statistics</h2>
        <p className="hint">
          No multiplayer runs match your filters. Upload co-op{" "}
          <code>.run</code> files or widen sidebar filters.
        </p>
      </main>
    );
  }

  return (
    <div className="mp-stack">
      <main className="panel mp-page">
        <header className="mp-header">
          <h2>Multiplayer statistics</h2>
          <CompactRunSummary wins={summary.wins} losses={summary.losses} />
        </header>

        <p className="hint">
          Win–loss by party lineup (your Steam friends). Click a cell to list
          matching runs below.
        </p>

        {missingPartnerIds > 0 && (
          <p className="lift-warning">
            {missingPartnerIds} co-op run(s) are missing partner ids. Re-import
            your history folder so friends show up (
            <strong>Import run history → Choose folder</strong>).
          </p>
        )}

        {PARTY_SIZES.map((playerCount) => (
          <PartySizeSection
            key={playerCount}
            playerCount={playerCount}
            runs={runs}
            profilePlayerIds={profilePlayerIds}
            steamNames={steamNames}
            selection={cellSelection}
            onSelectCell={(next) => {
              setCellSelection(next);
              const list = runsForPartySelection(
                runs,
                profilePlayerIds,
                next.playerCount,
                next.combinationKey,
                next.ascension,
              );
              setSelectedRunId(list[0]?.id ?? null);
            }}
          />
        ))}

        <section className="mp-section mp-player-badge-section">
          <div className="mp-section-head">
            <h3>Badges by player</h3>
            <BadgeMatrixModeToggle
              mode={badgeMatrixMode}
              onChange={setBadgeMatrixMode}
            />
          </div>
          <PlayerBadgeMatrixTable
            matrix={badgeMatrix}
            steamNames={steamNames}
            mode={badgeMatrixMode}
          />
        </section>
      </main>

      {cellSelection && (
        <Drilldown
          heading={drilldownHeading}
          runs={drilldownRuns}
          selectedRunId={selectedRunId}
          onSelectRun={setSelectedRunId}
          onClose={() => {
            setCellSelection(null);
            setSelectedRunId(null);
          }}
        />
      )}
    </div>
  );
}

function PartySizeSection({
  playerCount,
  runs,
  profilePlayerIds,
  steamNames,
  selection,
  onSelectCell,
}: {
  playerCount: 2 | 3 | 4;
  runs: RunSummary[];
  profilePlayerIds: string[];
  steamNames: SteamIdNameMap;
  selection: PartyCellSelection | null;
  onSelectCell: (sel: PartyCellSelection) => void;
}) {
  const { rows, ascensions } = useMemo(
    () => partyCombinationMatrix(runs, profilePlayerIds, playerCount),
    [runs, profilePlayerIds, playerCount],
  );

  const sectionRuns = useMemo(
    () => runs.filter((r) => (r.playerCount ?? 0) === playerCount),
    [runs, playerCount],
  );

  return (
    <section className="mp-section mp-party-section">
      <h3>{playerCount}-player games</h3>
      {sectionRuns.length === 0 ? (
        <p className="hint muted">No {playerCount}-player runs in this filter.</p>
      ) : rows.length === 0 ? (
        <p className="hint muted">
          {sectionRuns.length} run(s) here, but partner Steam ids are missing —
          re-import your <code>history</code> folder.
        </p>
      ) : (
        <div className="matrix-scroll">
          <table className="matrix mp-party-matrix">
            <thead>
              <tr>
                <th className="mp-ascension-sticky">Party</th>
                <th className="num">All</th>
                {ascensions.map((a) => (
                  <th key={a} className="num">
                    A{a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.combinationKey}>
                  <th scope="row" className="mp-ascension-sticky">
                    <span className="mp-party-label">
                      {formatPartyLabel(row.partnerSteamIds, steamNames)}
                    </span>
                    <span className="muted mp-partner-total">
                      {" "}
                      · {row.totals.runsTogether} runs
                    </span>
                  </th>
                  <td
                    className={
                      selection?.playerCount === playerCount &&
                      selection.combinationKey === row.combinationKey &&
                      selection.ascension === "all"
                        ? "td-selected"
                        : ""
                    }
                  >
                    <MatrixCell
                      cell={{
                        wins: row.totals.wins,
                        losses: row.totals.losses,
                        total: row.totals.runsTogether,
                      }}
                      selected={
                        selection?.playerCount === playerCount &&
                        selection.combinationKey === row.combinationKey &&
                        selection.ascension === "all"
                      }
                      onClick={() =>
                        onSelectCell({
                          playerCount,
                          combinationKey: row.combinationKey,
                          ascension: "all",
                        })
                      }
                    />
                  </td>
                  {ascensions.map((a) => {
                    const cell = row.byAscension.get(a);
                    const isSelected =
                      selection?.playerCount === playerCount &&
                      selection.combinationKey === row.combinationKey &&
                      selection.ascension === a;
                    if (!cell || cell.total === 0) {
                      return (
                        <td key={a} className="num mp-ascension-empty">
                          —
                        </td>
                      );
                    }
                    return (
                      <td
                        key={a}
                        className={`num ${isSelected ? "td-selected" : ""}`}
                      >
                        <MatrixCell
                          cell={cell}
                          selected={isSelected}
                          onClick={() =>
                            onSelectCell({
                              playerCount,
                              combinationKey: row.combinationKey,
                              ascension: a,
                            })
                          }
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlayerBadgeMatrixTable({
  matrix,
  steamNames,
  mode,
}: {
  matrix: ReturnType<typeof buildPlayerBadgeMatrix>;
  steamNames: SteamIdNameMap;
  mode: BadgeMatrixMode;
}) {
  const profileSet = new Set(matrix.profileSteamIds);
  if (matrix.playerSteamIds.length === 0 || matrix.badgeIds.length === 0) {
    return (
      <p className="hint muted">
        No per-player badge data yet. Re-import your <code>history</code> folder
        so co-op runs include every player&apos;s badges.
      </p>
    );
  }

  return (
    <div className="matrix-scroll">
      <table className="matrix mp-player-badge-matrix">
        <thead>
          <tr>
            <th className="mp-ascension-sticky">Player</th>
            {matrix.badgeIds.map((badgeId) => (
              <th key={badgeId} className="mp-badge-col-head">
                <BadgeTooltip badgeId={badgeId}>
                  <GameIcon
                    className="mp-badge-matrix-icon"
                    src={coopBadgeIconUrl(badgeId)}
                    alt={formatBadgeLabel(badgeId)}
                  />
                </BadgeTooltip>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.playerSteamIds.map((steamId) => {
            const playerRuns = playerCoopRunCount(matrix, steamId);
            return (
              <tr key={steamId}>
                <th scope="row" className="mp-ascension-sticky">
                  <a
                    href={steamProfileUrl(steamId)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {steamDisplayName(steamId, steamNames)}
                  </a>
                  {profileSet.has(steamId) ? (
                    <span className="muted mp-badge-you"> · you</span>
                  ) : null}
                  {mode === "proportion" ? (
                    <span className="muted mp-badge-player-runs">
                      {" "}
                      · {playerRuns} runs
                    </span>
                  ) : null}
                </th>
                {matrix.badgeIds.map((badgeId) => (
                  <td
                    key={badgeId}
                    className={`num mp-badge-matrix-cell${
                      badgeHasRarityTiers(badgeId)
                        ? " mp-badge-matrix-cell--tiered"
                        : ""
                    }${
                      mode === "proportion"
                        ? " mp-badge-matrix-cell--proportion"
                        : ""
                    }`}
                  >
                    <PlayerBadgeMatrixCell
                      badgeId={badgeId}
                      counts={playerBadgeRarityCounts(
                        matrix,
                        steamId,
                        badgeId,
                      )}
                      mode={mode}
                      playerRuns={playerRuns}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PlayerBadgeMatrixCell({
  badgeId,
  counts,
  mode,
  playerRuns,
}: {
  badgeId: string;
  counts: BadgeRarityCounts;
  mode: BadgeMatrixMode;
  playerRuns: number;
}) {
  const total =
    counts.bronze + counts.silver + counts.gold + counts.unknown;
  if (total === 0) {
    return <span className="muted">—</span>;
  }

  if (!badgeHasRarityTiers(badgeId)) {
    return (
      <>{formatBadgeMatrixValue(total, mode, playerRuns)}</>
    );
  }

  return (
    <span className="mp-badge-tier-nums">
      <TierCount
        tier="bronze"
        count={counts.bronze}
        mode={mode}
        playerRuns={playerRuns}
      />
      <span className="mp-badge-tier-sep muted">/</span>
      <TierCount
        tier="silver"
        count={counts.silver}
        mode={mode}
        playerRuns={playerRuns}
      />
      <span className="mp-badge-tier-sep muted">/</span>
      <TierCount
        tier="gold"
        count={counts.gold}
        mode={mode}
        playerRuns={playerRuns}
      />
    </span>
  );
}

function TierCount({
  tier,
  count,
  mode,
  playerRuns,
}: {
  tier: "bronze" | "silver" | "gold";
  count: number;
  mode: BadgeMatrixMode;
  playerRuns: number;
}) {
  const display = formatBadgeMatrixValue(count, mode, playerRuns);
  const isZero =
    mode === "count" ? count === 0 : badgeRate(count, playerRuns) === 0;
  return (
    <span
      className={`rarity ${tier}${isZero ? " mp-badge-tier-zero" : ""}`}
    >
      {display}
    </span>
  );
}

function formatPartyLabel(
  partnerSteamIds: string[],
  steamNames: SteamIdNameMap,
): string {
  const names = partnerSteamIds.map((id) => steamDisplayName(id, steamNames));
  if (names.length === 0) return "Unknown party";
  if (names.length === 1) return names[0]!;
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}