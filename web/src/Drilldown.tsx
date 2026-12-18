import type { CellSelection, RunSummary } from "./types";
import {
  formatCharacter,
  formatDuration,
  formatGameId,
  formatMode,
  formatRunDate,
  outcomeLabel,
  outcomeTone,
} from "./utils";

type DrilldownProps = {
  selection?: CellSelection;
  /** Overrides default character / ascension title when set. */
  heading?: string;
  runs: RunSummary[];
  selectedRunId: string | null;
  onSelectRun: (id: string) => void;
  onClose: () => void;
};

export function Drilldown({
  selection,
  heading,
  runs,
  selectedRunId,
  onSelectRun,
  onClose,
}: DrilldownProps) {
  const selected = runs.find((r) => r.id === selectedRunId) ?? null;
  const title =
    heading ??
    (selection
      ? `${formatCharacter(selection.character)} · Ascension ${selection.ascension}`
      : "Runs");

  return (
    <section className="drilldown panel">
      <div className="drilldown-head">
        <div>
          <h2>{title}</h2>
          <p className="hint">
            {runs.length} run{runs.length === 1 ? "" : "s"} matching current
            filters · click a row for full details
          </p>
        </div>
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="drilldown-body">
        <div className="run-list-wrap">
          <table className="run-list">
            <thead>
              <tr>
                <th>Date</th>
                <th>Result</th>
                <th>Mode</th>
                <th>Floors</th>
                <th>Time</th>
                <th>Seed</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => {
                const active = run.id === selectedRunId;
                return (
                  <tr
                    key={run.id}
                    className={active ? "selected" : ""}
                    onClick={() => onSelectRun(run.id)}
                  >
                    <td>{formatRunDate(run.startTime)}</td>
                    <td>
                      <span className={`pill pill-${outcomeTone(run)}`}>
                        {outcomeLabel(run)}
                      </span>
                    </td>
                    <td>{formatMode(run.gameMode)}</td>
                    <td>{run.floorsVisited || "—"}</td>
                    <td>{formatDuration(run.runTimeSeconds)}</td>
                    <td className="seed-cell" title={run.seed ?? undefined}>
                      {run.seed ? truncate(run.seed, 14) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selected ? (
          <RunDetail run={selected} />
        ) : (
          <div className="run-detail empty-detail panel-inner">
            <p className="muted">Select a run to see details.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function RunDetail({ run }: { run: RunSummary }) {
  const death =
    run.killedByEncounter !== "NONE.NONE"
      ? formatGameId(run.killedByEncounter)
      : run.killedByEvent !== "NONE.NONE"
        ? formatGameId(run.killedByEvent)
        : run.wasAbandoned
          ? "Abandoned"
          : run.win
            ? "Victory"
            : "—";

  return (
    <div className="run-detail panel-inner">
      <h3>Run details</h3>
      <dl className="detail-grid">
        <StatItem label="Result" value={outcomeLabel(run)} />
        <StatItem label="Ascension" value={`A${run.ascension}`} />
        <StatItem label="Game mode" value={formatMode(run.gameMode)} />
        <StatItem label="Build" value={run.buildId} />
        <StatItem label="Started" value={formatRunDate(run.startTime)} />
        <StatItem label="Duration" value={formatDuration(run.runTimeSeconds)} />
        <StatItem label="Floors visited" value={String(run.floorsVisited || "—")} />
        <StatItem label="Deck size" value={String(run.deckSize || "—")} />
        <StatItem label="Relics" value={String(run.relicCount)} />
        <StatItem label="Players" value={String(run.playerCount)} />
        <StatItem label="Ended by" value={death} />
        <StatItem label="Seed" value={run.seed ?? "—"} mono />
        {run.dreadStreak != null && (
          <StatItem label="Dread streak" value={String(run.dreadStreak)} />
        )}
        {run.isCustomGame && <StatItem label="Custom game" value="Yes" />}
        {run.platformType && (
          <StatItem label="Platform" value={run.platformType} />
        )}
      </dl>

      {run.acts.length > 0 && (
        <DetailList
          title="Acts"
          items={run.acts.map(formatGameId)}
        />
      )}

      {run.modifiers.length > 0 && (
        <DetailList
          title="Modifiers"
          items={run.modifiers.map(formatGameId)}
        />
      )}

      {run.badges.length > 0 && (
        <DetailList title="Badges" items={run.badges.map(formatGameId)} />
      )}

      {run.relics.length > 0 && (
        <DetailList
          title="Relics (pick order)"
          items={run.relics.map(formatGameId)}
        />
      )}

      {(run.deckCards?.length ?? 0) > 0 && (
        <DetailList
          title="Cards (final deck, unique)"
          items={run.deckCards.map(formatGameId)}
        />
      )}
    </div>
  );
}

function StatItem({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <>
      <dt>{label}</dt>
      <dd className={mono ? "mono" : undefined}>{value}</dd>
    </>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="detail-list">
      <h4>{title}</h4>
      <ul>
        {items.map((item, i) => (
          <li key={`${title}-${i}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max)}…` : s;
}