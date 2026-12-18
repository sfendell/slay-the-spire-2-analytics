type CompactRunSummaryProps = {
  wins: number;
  total: number;
  className?: string;
};

/** Small wins / total chip for filtered run sets. */
export function CompactRunSummary({
  wins,
  total,
  className = "",
}: CompactRunSummaryProps) {
  return (
    <div className={`run-summary-chip ${className}`.trim()}>
      <span className="run-summary-wins">{wins}W</span>
      <span className="run-summary-sep">/</span>
      <span className="run-summary-total">{total}</span>
    </div>
  );
}