import { useEffect, useMemo, useState } from "react";
import {
  aggregateRunBadges,
  dominantRarity,
  formatBadgeLabel,
} from "../shared/badges";
import { uniqueCoopSteamIds } from "../shared/coopPartners";
import {
  partyCombinationMatrix,
  parsePartyCombinationKey,
  runsForPartySelection,
} from "../shared/partyCombination";
import { badgeHasRarityTiers } from "../shared/badgeLocalization";
import {
  buildPlayerBadgeMatrix,
  playerBadgeRarityCounts,
  type BadgeRarityCounts,
} from "../shared/playerBadgeMatrix";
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

  const steamIdsToResolve = useMemo(
    () => uniqueCoopSteamIds(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  useEffect(() => {
    if (!steamIdsToResolve.length) return;
    void resolveSteamDisplayNames(steamIdsToResolve).then(setSteamNames);
  }, [steamIdsToResolve]);

  const badges = useMemo(() => aggregateRunBadges(runs), [runs]);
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

        <section className="mp-section">
          <h3>Post-game badges</h3>
          {badges.length === 0 ? (
            <p className="muted">No badge data in these runs.</p>
          ) : (
            <ul className="mp-badge-grid">
              {badges.map((row) => {
                const tone = dominantRarity(row);
                return (
                  <li
                    key={row.id}
                    className={`mp-badge-card mp-badge-card--${tone}`}
                  >
                    <BadgeTooltip badgeId={row.id}>
                      <GameIcon
                        className="mp-badge-icon"
                        src={coopBadgeIconUrl(row.id)}
                        alt={formatBadgeLabel(row.id)}
                      />
                    </BadgeTooltip>
                    <div className="mp-badge-copy">
                      <span className="mp-badge-name">
                        {formatBadgeLabel(row.id)}
                      </span>
                      <span className="mp-badge-count">{row.total}×</span>
                      <span className="mp-badge-rarities muted">
                        {row.gold > 0 && (
                          <span className="rarity gold">{row.gold} gold</span>
                        )}
                        {row.silver > 0 && (
                          <span className="rarity silver">
                            {row.silver} silver
                          </span>
                        )}
                        {row.bronze > 0 && (
                          <span className="rarity bronze">
                            {row.bronze} bronze
                          </span>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mp-section mp-player-badge-section">
          <h3>Badges by player</h3>
          <p className="hint small muted">
            Times each player earned a badge in these co-op runs (including you).
            Tiered badges show bronze / silver / gold counts.
          </p>
          <PlayerBadgeMatrixTable
            matrix={badgeMatrix}
            steamNames={steamNames}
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
}: {
  matrix: ReturnType<typeof buildPlayerBadgeMatrix>;
  steamNames: SteamIdNameMap;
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
          {matrix.playerSteamIds.map((steamId) => (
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
              </th>
              {matrix.badgeIds.map((badgeId) => (
                <td
                  key={badgeId}
                  className={`num mp-badge-matrix-cell${
                    badgeHasRarityTiers(badgeId)
                      ? " mp-badge-matrix-cell--tiered"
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
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlayerBadgeMatrixCell({
  badgeId,
  counts,
}: {
  badgeId: string;
  counts: BadgeRarityCounts;
}) {
  const total =
    counts.bronze + counts.silver + counts.gold + counts.unknown;
  if (total === 0) {
    return <span className="muted">—</span>;
  }

  if (!badgeHasRarityTiers(badgeId)) {
    return <>{total}</>;
  }

  return (
    <span className="mp-badge-tier-nums">
      <TierCount tier="bronze" value={counts.bronze} />
      <span className="mp-badge-tier-sep muted">/</span>
      <TierCount tier="silver" value={counts.silver} />
      <span className="mp-badge-tier-sep muted">/</span>
      <TierCount tier="gold" value={counts.gold} />
    </span>
  );
}

function TierCount({
  tier,
  value,
}: {
  tier: "bronze" | "silver" | "gold";
  value: number;
}) {
  return (
    <span
      className={`rarity ${tier}${value === 0 ? " mp-badge-tier-zero" : ""}`}
    >
      {value}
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