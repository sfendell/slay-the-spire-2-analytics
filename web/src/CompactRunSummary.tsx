type CompactRunSummaryProps = {
  wins: number;
  losses: number;
  className?: string;
};

/** Small wins / losses chip for filtered run sets. */
export function CompactRunSummary({
  wins,
  losses,
  className = "",
}: CompactRunSummaryProps) {
  return (
    <div className={`run-summary-chip ${className}`.trim()}>
      <span className="run-summary-wins">{wins}W</span>
      <span className="run-summary-sep">/</span>
      <span className="run-summary-losses">{losses}L</span>
    </div>
  );
}