import { formatPct } from "./utils";

export function MatrixCell({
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