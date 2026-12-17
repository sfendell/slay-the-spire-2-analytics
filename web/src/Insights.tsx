import { useMemo, useState, type ReactNode } from "react";
import {
  computeLift,
  deathsByEncounterTier,
  deathsByEvent,
  defeatRuns,
  lossRuns,
  runsWithDeckCards,
  runsWithRelics,
  topLift,
  winRuns,
} from "./analytics";
import type { RunSummary } from "./types";

type InsightsProps = {
  runs: RunSummary[];
};

type LiftKind = "cards" | "relics";

export function Insights({ runs }: InsightsProps) {
  const [minAppearances, setMinAppearances] = useState(5);
  const [liftKind, setLiftKind] = useState<LiftKind>("cards");

  const bosses = useMemo(() => deathsByEncounterTier(runs, "boss"), [runs]);
  const elites = useMemo(() => deathsByEncounterTier(runs, "elite"), [runs]);
  const normals = useMemo(() => deathsByEncounterTier(runs, "normal"), [runs]);
  const events = useMemo(() => deathsByEvent(runs), [runs]);

  const liftStats = useMemo(() => {
    const getter =
      liftKind === "cards"
        ? (r: RunSummary) => r.deckCards ?? []
        : (r: RunSummary) => r.relics ?? [];
    return computeLift(runs, getter, minAppearances);
  }, [runs, liftKind, minAppearances]);

  const skewWin = useMemo(() => topLift(liftStats, "wins"), [liftStats]);
  const skewLoss = useMemo(() => topLift(liftStats, "losses"), [liftStats]);

  const deckCoverage = runsWithDeckCards(runs);
  const relicCoverage = runsWithRelics(runs);
  const missingCardData = liftKind === "cards" && runs.length > 0 && deckCoverage === 0;
  const missingRelicData =
    liftKind === "relics" && runs.length > 0 && relicCoverage === 0;
  const needBothOutcomes = winRuns(runs).length === 0 || lossRuns(runs).length === 0;

  const defeats = defeatRuns(runs).length;
  const wins = winRuns(runs).length;
  const losses = lossRuns(runs).length;

  return (
    <div className="insights">
      <header className="insights-intro">
        <h2>Insights</h2>
        <p className="hint">
          Uses the same filters as the matrix. Deaths count in-run defeats only
          (not abandoned). Cards and relics use final deck / relic list per run.
        </p>
        <p className="insights-summary muted">
          {wins} wins · {losses} losses ({defeats} defeats in combat/events) ·{" "}
          {runs.length} runs total
        </p>
      </header>

      <div className="insights-grid">
        <DeathTable
          title="Bosses that kill you most"
          caption="Combat defeats where killed_by_encounter is a boss"
          rows={bosses}
          empty="No boss defeats in filtered runs."
        />
        <DeathTable
          title="Elites that kill you most"
          caption="Combat defeats where killed_by_encounter is an elite"
          rows={elites}
          empty="No elite defeats in filtered runs."
        />
        <DeathTable
          title="Other encounters (normal)"
          caption="Non-elite, non-boss combat deaths"
          rows={normals}
          empty="None in filtered runs."
        />
        <DeathTable
          title="Events that end your run"
          caption="Defeats attributed to killed_by_event"
          rows={events}
          empty="No event deaths in filtered runs."
        />
      </div>

      <section className="panel lift-section">
        <div className="lift-head">
          <div>
            <h3>Win vs loss skew</h3>
            <p className="hint">
              Compare how often an item appears in winning runs vs losing runs
              (Δ = win rate − loss rate among filtered runs).
            </p>
          </div>
          <div className="lift-controls">
            <label className="field inline-field">
              <span>Item type</span>
              <select
                value={liftKind}
                onChange={(e) => setLiftKind(e.target.value as LiftKind)}
              >
                <option value="cards">Cards (final deck)</option>
                <option value="relics">Relics</option>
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

        {missingCardData && (
          <p className="lift-warning">
            No card lists on these runs — usually because they were saved in this
            browser before deck parsing was added. Re-upload your{" "}
            <code>.run</code> files (or history folder) at the top; nothing is
            lost if you upload the same files again.
          </p>
        )}
        {missingRelicData && (
          <p className="lift-warning">
            No relic data on filtered runs. Re-upload your run history or widen
            filters.
          </p>
        )}
        {needBothOutcomes && !missingCardData && !missingRelicData && (
          <p className="lift-warning muted">
            Skew needs both wins and losses in the filtered set — try Outcome:
            All runs, or include more characters / ascensions.
          </p>
        )}

        <p className="hint lift-coverage">
          Data coverage: {deckCoverage}/{runs.length} runs with deck cards ·{" "}
          {relicCoverage}/{runs.length} with relics
        </p>

        <div className="lift-tables">
          <LiftTable
            title="Shows up more in wins"
            subtitle="Positive Δ — more common on winning runs"
            rows={skewWin}
            emptyReason={
              missingCardData || missingRelicData
                ? "Re-import runs to populate item lists."
                : needBothOutcomes
                  ? "Need both wins and losses in the filtered set."
                  : liftStats.length === 0
                    ? "No items meet the min appearances threshold — try lowering it."
                    : "No items skew strongly toward wins."
            }
          />
          <LiftTable
            title="Shows up more in losses"
            subtitle="Negative Δ — more common on losing runs"
            rows={skewLoss}
            emptyReason={
              missingCardData || missingRelicData
                ? "Re-import runs to populate item lists."
                : needBothOutcomes
                  ? "Need both wins and losses in the filtered set."
                  : liftStats.length === 0
                    ? "No items meet the min appearances threshold — try lowering it."
                    : "No items skew strongly toward losses."
            }
          />
        </div>
      </section>
    </div>
  );
}

function DeathTable({
  title,
  caption,
  rows,
  empty,
}: {
  title: string;
  caption: string;
  rows: { label: string; count: number }[];
  empty: string;
}) {
  const max = rows[0]?.count ?? 1;
  return (
    <section className="panel insight-card">
      <h3>{title}</h3>
      <p className="hint">{caption}</p>
      {rows.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <table className="rank-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Defeats</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 15).map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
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
      )}
    </section>
  );
}

function LiftTable({
  title,
  subtitle,
  rows,
  emptyReason,
}: {
  title: string;
  subtitle: string;
  emptyReason: string;
  rows: {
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
        <table className="rank-table">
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
              <tr key={row.label}>
                <td>{row.label}</td>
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