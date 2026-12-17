import { useMemo, useState, type ReactNode } from "react";
import {
  parseEncounterItemKey,
  runsMissingActEncounterData,
} from "../shared/encounters";
import { GameIcon } from "./GameIcon";
import { bossEncounterIconUrl, iconUrlForGameId } from "./gameIcons";
import { deckCardsForAnalytics } from "../shared/startingCards";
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

  const [minAppearances, setMinAppearances] = useState(5);
  const [liftKind, setLiftKind] = useState<LiftKind>("cards");
  const [skewCharacter, setSkewCharacter] = useState("all");
  const [skewAscension, setSkewAscension] = useState("all");

  const skewRuns = useMemo(
    () => filterRunsForSkew(runs, skewCharacter, skewAscension),
    [runs, skewCharacter, skewAscension],
  );

  const liftStats = useMemo(() => {
    const getter = liftGetter(liftKind);
    const labelForItem =
      liftKind === "elites" || liftKind === "bosses"
        ? (key: string) => formatGameId(parseEncounterItemKey(key).id)
        : undefined;
    return computeLift(skewRuns, getter, minAppearances, labelForItem);
  }, [skewRuns, liftKind, minAppearances]);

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
        <p className="hint">
          Death tables use sidebar filters, split by act (columns) and encounter
          type (rows). Win/loss skew has its own character and ascension
          filters below. Cards exclude strikes, defends, and other starters.
        </p>
        {needsActReimport && (
          <p className="lift-warning">
            Act columns need a fresh import — re-upload your <code>.run</code>{" "}
            files so deaths include act from map history.
          </p>
        )}
        <p className="insights-summary muted">
          {wins} wins · {losses} losses ({defeats} in-combat defeats) ·{" "}
          {runs.length} runs
        </p>
      </header>

      <section className="panel death-matrix-panel">
        <h3>What kills you (by act)</h3>
        <p className="hint">Combat defeats only — in-combat losses by act.</p>
        <div className="death-matrix">
          <div className="death-matrix-corner" />
          {ACT_COLUMNS.map((act) => (
            <div key={act} className="death-matrix-col-head">
              Act {act + 1}
            </div>
          ))}
          {DEATH_ROWS.map(({ tier, label }) => (
            <div key={tier} className="death-matrix-row">
              <div className="death-matrix-row-head">{label}</div>
              {ACT_COLUMNS.map((act) => (
                <DeathCell
                  key={`${tier}-${act}`}
                  rows={deathGrid[tier][act]}
                  tier={tier}
                  actIndex={act}
                />
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="panel lift-section">
        <div className="lift-head">
          <div>
            <h3>Win vs loss skew</h3>
            <p className="hint">
              How often something appears on winning runs vs losing runs (Δ =
              win rate − loss rate). Elites/bosses use encounters faced in the
              run map (re-import runs if coverage is 0).
            </p>
          </div>
          <div className="lift-controls">
            <label className="field inline-field">
              <span>Item type</span>
              <select
                value={liftKind}
                onChange={(e) => setLiftKind(e.target.value as LiftKind)}
              >
                <option value="cards">Cards (deck, no starters)</option>
                <option value="relics">Relics</option>
                <option value="elites">Elites faced</option>
                <option value="bosses">Bosses faced</option>
              </select>
            </label>
            <label className="field inline-field">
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
            <label className="field inline-field">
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
            <label className="field inline-field">
              <span>Min appearances</span>
              <input
                type="number"
                min={2}
                max={50}
                value={minAppearances}
                onChange={(e) => setMinAppearances(Number(e.target.value))}
              />
            </label>
          </div>
        </div>

        {missingData && <p className="lift-warning">{missingData}</p>}
        {needBothOutcomes && !missingData && (
          <p className="lift-warning muted">
            Skew needs both wins and losses — widen character/ascension or set
            Outcome to All runs in the sidebar.
          </p>
        )}

        <p className="hint lift-coverage">
          Skew sample: {skewRuns.length} runs · cards {deckCoverage} · relics{" "}
          {relicCoverage} · elites {eliteCoverage} · bosses {bossCoverage}
        </p>

        <div className="lift-tables">
          <LiftTable
            title="Shows up more in wins"
            subtitle="Positive Δ"
            rows={skewWin}
            emptyReason={emptyReason.wins}
            iconKind={skewIconKind(liftKind)}
            rowKey={(row) => row.label}
          />
          <LiftTable
            title="Shows up more in losses"
            subtitle="Negative Δ"
            rows={skewLoss}
            emptyReason={emptyReason.losses}
            iconKind={skewIconKind(liftKind)}
            rowKey={(row) => row.label}
          />
        </div>
      </section>
    </div>
  );
}

function DeathCell({
  rows,
  tier,
  actIndex,
}: {
  rows: { label: string; count: number; id?: string; actIndex?: number | null }[];
  tier: EncounterTier;
  actIndex: number;
}) {
  const max = rows[0]?.count ?? 1;
  if (rows.length === 0) {
    return (
      <div className="death-matrix-cell empty">
        <p className="muted">—</p>
      </div>
    );
  }
  return (
    <div className="death-matrix-cell">
      <table className="rank-table compact-rank">
        <tbody>
          {rows.slice(0, 8).map((row) => (
            <tr key={`${row.id ?? row.label}#${row.actIndex ?? ""}`}>
              <td className="name-cell">
                {tier === "boss" && row.id ? (
                  <GameIcon
                    className="game-icon row-icon"
                    src={bossEncounterIconUrl(row.id, actIndex)}
                    alt={row.label}
                  />
                ) : null}
                <span>{row.label}</span>
              </td>
              <td className="num">{row.count}</td>
              <td className="bar-cell">
                <div className="bar-track">
                  <div
                    className="bar-fill bar-loss"
                    style={{ width: `${(row.count / max) * 100}%` }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
      return (r) => deckCardsForAnalytics(r.deckCards ?? []);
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

function LiftTable({
  title,
  subtitle,
  rows,
  emptyReason,
  rowKey,
  iconKind,
}: {
  title: string;
  subtitle: string;
  emptyReason: string;
  rowKey: (row: { label: string }) => string;
  iconKind: "relic" | "boss" | null;
  rows: {
    id: string;
    label: string;
    winWith: number;
    lossWith: number;
    winTotal: number;
    lossTotal: number;
    winRate: number;
    lossRate: number;
    delta: number;
  }[];
}) {
  return (
    <LiftCard title={title} subtitle={subtitle}>
      {rows.length === 0 ? (
        <p className="muted">{emptyReason}</p>
      ) : (
        <table className="rank-table compact-rank lift-rank">
          <thead>
            <tr>
              <th>Name</th>
              <th>Win runs</th>
              <th>Loss runs</th>
              <th>Δ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                <td className="name-cell">
                  {iconKind ? (
                    <GameIcon
                      className="game-icon row-icon"
                      src={iconUrlForGameId(row.id, iconKind)}
                      alt={row.label}
                    />
                  ) : null}
                  <span>{row.label}</span>
                </td>
                <td className="num">
                  {row.winWith}/{row.winTotal}
                  <span className="sub"> {pct(row.winRate)}</span>
                </td>
                <td className="num">
                  {row.lossWith}/{row.lossTotal}
                  <span className="sub"> {pct(row.lossRate)}</span>
                </td>
                <td className={`num delta ${row.delta >= 0 ? "pos" : "neg"}`}>
                  {row.delta >= 0 ? "+" : ""}
                  {pct(row.delta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </LiftCard>
  );
}

function LiftCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="lift-card">
      <h4>{title}</h4>
      <p className="hint">{subtitle}</p>
      {children}
    </div>
  );
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}