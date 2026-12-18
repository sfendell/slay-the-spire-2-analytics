import type { BadgeMatrixMode } from "../shared/soloBadgeMatrix";

type BadgeMatrixModeToggleProps = {
  mode: BadgeMatrixMode;
  onChange: (mode: BadgeMatrixMode) => void;
};

export function BadgeMatrixModeToggle({
  mode,
  onChange,
}: BadgeMatrixModeToggleProps) {
  return (
    <div className="view-tabs mp-badge-matrix-tabs">
      <button
        type="button"
        className={mode === "count" ? "tab on" : "tab"}
        onClick={() => onChange("count")}
      >
        Count
      </button>
      <button
        type="button"
        className={mode === "proportion" ? "tab on" : "tab"}
        onClick={() => onChange("proportion")}
      >
        Proportion of runs
      </button>
    </div>
  );
}