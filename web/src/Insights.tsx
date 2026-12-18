import { useMemo, useState } from "react";
import {
  parseEncounterItemKey,
  runsMissingActEncounterData,
} from "../shared/encounters";
import { CardTooltip } from "./CardTooltip";
import { GameIcon } from "./GameIcon";
import { bossEncounterIconUrl, iconUrlForGameId } from "./gameIcons";
import {
  allCardPoolsSet,
  CARD_POOLS,
  formatCardPoolLabel,
  type CardPool,
} from "../shared/cardCategories";
import { deckCardsForInsights } from "../shared/deckCardsForInsights";
import {
  computeLift,
  deathsByEncounterTier,
  defeatRuns,
  encounterLiftKeys,
  filterRunsForSkew,
  lossRuns,
  runsWithBossData,
  runsWithDeckCards,
  runsWithEliteData,
  runsWithRelics,
  topLift,
  type LiftStat,
  winRuns,
} from "./analytics";
import type { RunSummary } from "./types";
import { formatCharacter, formatGameId } from "./utils";

type InsightsProps = {
  runs: RunSummary[];
};

type LiftKind = "cards" | "relics" | "elites" | "bosses";

type EncounterTier = "boss" | "elite" | "normal";

const DEATH_ROWS: { tier: EncounterTier; label: string }[] = [
  { tier: "boss", label: "Bosses" },
  { tier: "elite", label: "Elites" },
  { tier: "normal", label: "Normals" },
];

const ACT_COLUMNS = [0, 1, 2] as const;

export function Insights({ runs }: InsightsProps) {
  const deathGrid = useMemo(() => {
    const grid: Record<EncounterTier, Record<number, ReturnType<typeof deathsByEncounterTier>>> = {
      boss: {},
      elite: {},
      normal: {},
    };
    for (const { tier } of DEATH_ROWS) {
      for (const act of ACT_COLUMNS) {
        grid[tier][act] = deathsByEncounterTier(runs, tier, act);
      }
    }
    return grid;
  }, [runs]);

  const needsActReimport = useMemo(
    () => runsMissingActEncounterData(runs),
    [runs],
  );

  const characterOptions = useMemo(
    () => [...new Set(runs.map((r) => r.character))].sort(),
    [runs],
  );
  const ascensionOptions = useMemo(
    () => [...new Set(runs.map((r) => r.ascension))].sort((a, b) => a - b),
    [runs],
  );

  const [minAppearances, setMinAppearances] = useState(1);
  const [liftKind, setLiftKind] = useState<LiftKind>("cards");
  const [skewCharacter, setSkewCharacter] = useState("all");
  const [skewAscension, setSkewAscension] = useState("all");
  const [cardPoolFilter, setCardPoolFilter] = useState<Set<CardPool>>(() =>
    allCardPoolsSet(),
  );

  const skewRuns = useMemo(
    () => filterRunsForSkew(runs, skewCharacter, skewAscension),
    [runs, skewCharacter, skewAscension],
  );

  const liftStats = useMemo(() => {
    const getter =
      liftKind === "cards"
        ? (r: RunSummary) =>
            deckCardsForInsights(r.deckCards ?? [], cardPoolFilter)
        : liftGetter(liftKind);
    const labelForItem =
      liftKind === "elites" || liftKind === "bosses"
        ? (key: string) => formatGameId(parseEncounterItemKey(key).id)
        : undefined;
    return computeLift(skewRuns, getter, minAppearances, labelForItem);
  }, [skewRuns, liftKind, minAppearances, cardPoolFilter]);

  const skewWin = useMemo(() => topLift(liftStats, "wins"), [liftStats]);
  const skewLoss = useMemo(() => topLift(liftStats, "losses"), [liftStats]);

  const deckCoverage = runsWithDeckCards(skewRuns);
  const relicCoverage = runsWithRelics(skewRuns);
  const eliteCoverage = runsWithEliteData(skewRuns);
  const bossCoverage = runsWithBossData(skewRuns);

  const missingData = missingMessage(liftKind, skewRuns.length, {
    deck: deckCoverage,
    relic: relicCoverage,
    elite: eliteCoverage,
    boss: bossCoverage,
  });

  const needBothOutcomes =
    winRuns(skewRuns).length === 0 || lossRuns(skewRuns).length === 0;

  const defeats = defeatRuns(runs).length;
  const wins = winRuns(runs).length;
  const losses = lossRuns(runs).length;

  const emptyReason = buildEmptyReason(
    missingData,
    needBothOutcomes,
    liftStats.length === 0,
  );

  return (
    <div className="insights">
      <header className="insights-intro">
        <h2>Insights</h2>
        {needsActReimport && (
          <p className="lift-warning">
            Act columns need a fresh import — re-upload your <code>.run</code>{" "}
            files so deaths include act from map history.
          </p>
        )}
        <p className="insights-summary muted">
          Solo runs only — {wins} wins · {losses} losses ({defeats} in-combat
          defeats) · {runs.length} runs
        </p>
      </header>

      <section className="panel death-matrix-panel">
        <h3>What kills you</h3>
        <div className="death-matrix">
          <div className="death-matrix-corner" />
          {ACT_COLUMNS.map((act) => (
            <div key={act} className="death-matrix-col-head">
              Act {act + 1}
            </div>
          ))}
          {DEATH_ROWS.map(({ tier, label }) => (
            <DeathTierRows
              key={tier}
              tier={tier}
              label={label}
              byAct={ACT_COLUMNS.map((act) => deathGrid[tier][act])}
            />
          ))}
        </div>
      </section>

      <section className="panel lift-section">
        <div className="lift-toolbar" role="group" aria-label="Skew filters">
          <div className="lift-toolbar-title">
            <h3>Win vs loss skew</h3>
          </div>
          <label className="lift-field">
            <span>Item type</span>
            <select
              value={liftKind}
              onChange={(e) => setLiftKind(e.target.value as LiftKind)}
            >
              <option value="cards">Cards</option>
              <option value="relics">Relics</option>
              <option value="elites">Elites faced</option>
              <option value="bosses">Bosses faced</option>
            </select>
          </label>
          <label className="lift-field">
            <span>Character</span>
            <select
              value={skewCharacter}
              onChange={(e) => setSkewCharacter(e.target.value)}
            >
              <option value="all">All characters</option>
              {characterOptions.map((c) => (
                <option key={c} value={c}>
                  {formatCharacter(c)}
                </option>
              ))}
            </select>
          </label>
          <label className="lift-field">
            <span>Ascension</span>
            <select
              value={skewAscension}
              onChange={(e) => setSkewAscension(e.target.value)}
            >
              <option value="all">All ascensions</option>
              {ascensionOptions.map((a) => (
                <option key={a} value={String(a)}>
                  A{a}
                </option>
              ))}
            </select>
          </label>
          <label className="lift-field lift-field--narrow">
            <span>Min appearances</span>
            <input
              type="number"
              min={1}
              max={50}
              value={minAppearances}
              onChange={(e) => setMinAppearances(Number(e.target.value))}
            />
          </label>
        </div>

        {liftKind === "cards" && (
          <div className="lift-card-pools">
            <span className="lift-card-pools-label">Card pools</span>
            <div className="chips">
              {CARD_POOLS.map((pool) => (
                <button
                  key={pool}
                  type="button"
                  className={cardPoolFilter.has(pool) ? "chip on" : "chip"}
                  aria-pressed={cardPoolFilter.has(pool)}
                  onClick={() => {
                    setCardPoolFilter((prev) => {
                      const next = new Set(prev);
                      if (next.has(pool)) next.delete(pool);
                      else next.add(pool);
                      return next;
                    });
                  }}
                >
                  {formatCardPoolLabel(pool)}
                </button>
              ))}
            </div>
          </div>
        )}

        {missingData && <p className="lift-warning">{missingData}</p>}
        {needBothOutcomes && !missingData && (
          <p className="lift-warning muted">
            Skew needs both wins and losses — widen character or ascension in
            the skew filters above.
          </p>
        )}

        <LiftSkewGrid
          winRows={skewWin}
          lossRows={skewLoss}
          winEmpty={emptyReason.wins}
          lossEmpty={emptyReason.losses}
          iconKind={skewIconKind(liftKind)}
          cardTooltips={liftKind === "cards"}
        />
      </section>
    </div>
  );
}

type DeathRow = {
  label: string;
  count: number;
  id?: string;
  actIndex?: number | null;
};

const DEATH_ROWS_PER_ACT = 8;

/** One horizontal band per rank index so Act 1–3 stay aligned. */
function DeathTierRows({
  tier,
  label,
  byAct,
}: {
  tier: EncounterTier;
  label: string;
  byAct: DeathRow[][];
}) {
  const perAct = byAct.map((rows) => rows.slice(0, DEATH_ROWS_PER_ACT));
  const maxLen = Math.max(0, ...perAct.map((rows) => rows.length));

  return (
    <div
      className={`death-tier-block${maxLen === 0 ? " death-tier-block--no-data" : ""}`}
      style={{ ["--death-rows" as string]: String(Math.max(maxLen, 1)) }}
    >
      <div className="death-matrix-row-head">{label}</div>
      {maxLen > 0 &&
        Array.from({ length: maxLen }, (_, rowIndex) =>
          ACT_COLUMNS.map((actIndex, colIndex) => {
            const rows = perAct[colIndex]!;
            const row = rows[rowIndex];
            const max = rows[0]?.count ?? 1;
            return (
              <DeathMatrixEntry
                key={`${actIndex}-${rowIndex}`}
                row={row}
                tier={tier}
                actIndex={actIndex}
                maxCount={max}
              />
            );
          }),
        )}
    </div>
  );
}

function DeathMatrixEntry({
  row,
  tier,
  actIndex,
  maxCount,
}: {
  row?: DeathRow;
  tier: EncounterTier;
  actIndex: number;
  maxCount: number;
}) {
  if (!row) {
    return <div className="death-matrix-entry empty" aria-hidden />;
  }

  const showBossIcon = tier === "boss" && row.id;

  return (
    <div className="death-matrix-entry">
      <div className="name-cell">
        {showBossIcon ? (
          <GameIcon
            className="game-icon row-icon"
            src={bossEncounterIconUrl(row.id!, actIndex)}
            alt={row.label}
          />
        ) : (
          <span className="death-icon-slot" aria-hidden />
        )}
        <span className="death-name" title={row.label}>
          {row.label}
        </span>
      </div>
      <span className="num">{row.count}</span>
      <div className="bar-cell">
        <div className="bar-track">
          <div
            className="bar-fill bar-loss"
            style={{ width: `${(row.count / maxCount) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function skewIconKind(kind: LiftKind): "relic" | "boss" | null {
  if (kind === "relics") return "relic";
  if (kind === "bosses") return "boss";
  return null;
}

function liftGetter(kind: LiftKind): (run: RunSummary) => string[] {
  switch (kind) {
    case "cards":
      return (r) => deckCardsForInsights(r.deckCards ?? [], allCardPoolsSet());
    case "relics":
      return (r) => r.relics ?? [];
    case "elites":
      return (r) => encounterLiftKeys(r, "elites", "all");
    case "bosses":
      return (r) => encounterLiftKeys(r, "bosses", "all");
  }
}

function missingMessage(
  kind: LiftKind,
  total: number,
  cov: { deck: number; relic: number; elite: number; boss: number },
): string | null {
  if (total === 0) return "No runs match the skew filters.";
  if (kind === "cards" && cov.deck === 0)
    return "No deck data — re-upload your .run files to refresh card lists.";
  if (kind === "relics" && cov.relic === 0)
    return "No relic data on these runs.";
  if (kind === "elites" && cov.elite === 0)
    return "No elite encounter data — re-upload runs (map history is parsed on import).";
  if (kind === "bosses" && cov.boss === 0)
    return "No boss encounter data — re-upload runs (map history is parsed on import).";
  return null;
}

function buildEmptyReason(
  missing: string | null,
  needBoth: boolean,
  noItems: boolean,
): { wins: string; losses: string } {
  if (missing) {
    const m = missing;
    return { wins: m, losses: m };
  }
  if (needBoth) {
    const m = "Need both wins and losses in the skew sample.";
    return { wins: m, losses: m };
  }
  if (noItems) {
    const m = "No items meet min appearances — try lowering the threshold.";
    return { wins: m, losses: m };
  }
  return {
    wins: "No strong win skew at this threshold.",
    losses: "No strong loss skew at this threshold.",
  };
}

/** Win/loss skew tables share row bands so borders line up across columns. */
function LiftSkewGrid({
  winRows,
  lossRows,
  winEmpty,
  lossEmpty,
  iconKind,
  cardTooltips,
}: {
  winRows: LiftStat[];
  lossRows: LiftStat[];
  winEmpty: string;
  lossEmpty: string;
  iconKind: "relic" | "boss" | null;
  cardTooltips: boolean;
}) {
  const rowCount = Math.max(winRows.length, lossRows.length);
  const bothEmpty = rowCount === 0;

  return (
    <div className="lift-skew-board">
      {bothEmpty ? (
        <div className="lift-skew-empty">
          <p className="muted">{winEmpty}</p>
          <p className="muted">{lossEmpty}</p>
        </div>
      ) : (
        <>
          <div className="lift-skew-row lift-skew-banners">
            <LiftPaneBanner
              title="Shows up more in wins"
              tone="win"
            />
            <LiftPaneBanner
              title="Shows up more in losses"
              tone="loss"
            />
          </div>
          <div className="lift-skew-row">
            <div className="lift-pane">
              <LiftSkewColHead />
            </div>
            <div className="lift-pane">
              <LiftSkewColHead />
            </div>
          </div>
          {Array.from({ length: rowCount }, (_, i) => (
            <div className="lift-skew-row" key={i}>
              <div className="lift-pane">
                <LiftSkewSide
                  row={winRows[i]}
                  iconKind={iconKind}
                  cardTooltips={cardTooltips}
                  emptyNote={i === 0 && winRows.length === 0 ? winEmpty : null}
                />
              </div>
              <div className="lift-pane">
                <LiftSkewSide
                  row={lossRows[i]}
                  iconKind={iconKind}
                  cardTooltips={cardTooltips}
                  emptyNote={
                    i === 0 && lossRows.length === 0 ? lossEmpty : null
                  }
                />
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function LiftPaneBanner({
  title,
  tone,
}: {
  title: string;
  tone: "win" | "loss";
}) {
  return (
    <div className={`lift-pane lift-pane--banner lift-pane--${tone}`}>
      <span className="lift-pane-banner-title">{title}</span>
    </div>
  );
}

function LiftSkewColHead() {
  return (
    <div className="lift-skew-side lift-skew-side--head">
      <span>Name</span>
      <span>Win runs</span>
      <span>Loss runs</span>
    </div>
  );
}

function LiftSkewSide({
  row,
  iconKind,
  cardTooltips,
  emptyNote,
}: {
  row?: LiftStat;
  iconKind: "relic" | "boss" | null;
  cardTooltips: boolean;
  emptyNote: string | null;
}) {
  if (!row) {
    return (
      <div className="lift-skew-side lift-skew-side--blank" aria-hidden>
        {emptyNote ? <p className="muted lift-skew-empty-note">{emptyNote}</p> : null}
      </div>
    );
  }

  const nameLabel = (
    <>
      {iconKind ? (
        <GameIcon
          className="game-icon row-icon"
          src={iconUrlForGameId(row.id, iconKind)}
          alt={row.label}
        />
      ) : null}
      {cardTooltips ? (
        <CardTooltip cardId={row.id}>
          <span className="lift-name lift-name--link">{row.label}</span>
        </CardTooltip>
      ) : (
        <span className="lift-name">{row.label}</span>
      )}
    </>
  );

  return (
    <div className="lift-skew-side">
      <div className="name-cell">
        <span className="lift-name-wrap" title={row.label}>
          {nameLabel}
        </span>
      </div>
      <span className="num lift-rate-cell">
        <span className="lift-rate-count">
          {row.winWith}/{row.appearances}
        </span>
        <span className="lift-rate-pct">{pct(row.winRate)}</span>
      </span>
      <span className="num lift-rate-cell">
        <span className="lift-rate-count">
          {row.lossWith}/{row.appearances}
        </span>
        <span className="lift-rate-pct">{pct(row.lossRate)}</span>
      </span>
    </div>
  );
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}