import { useMemo, useState } from "react";
import { formatBadgeLabel } from "../shared/badges";
import {
  buildSoloBadgeMatrix,
  formatBadgeMatrixValue,
  SOLO_BADGE_TIERS,
  soloBadgeTierCount,
  type BadgeMatrixMode,
  type SoloBadgeTier,
} from "../shared/soloBadgeMatrix";
import type { RunSummary } from "./types";
import { BadgeMatrixModeToggle } from "./BadgeMatrixModeToggle";
import { BadgeTooltip } from "./BadgeTooltip";
import { GameIcon } from "./GameIcon";
import { coopBadgeIconUrl } from "./gameIcons";

const TIER_LABEL: Record<SoloBadgeTier, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
};

type SoloBadgeMatrixSectionProps = {
  runs: RunSummary[];
};

export function SoloBadgeMatrixSection({ runs }: SoloBadgeMatrixSectionProps) {
  const [mode, setMode] = useState<BadgeMatrixMode>("count");
  const matrix = useMemo(() => buildSoloBadgeMatrix(runs), [runs]);

  if (matrix.runCount === 0) {
    return null;
  }

  return (
    <section className="solo-badge-section">
      <div className="mp-section-head">
        <h3>Badges</h3>
        <BadgeMatrixModeToggle mode={mode} onChange={setMode} />
      </div>
      {matrix.badgeIds.length === 0 ? null : (
        <div className="matrix-scroll">
          <table className="matrix mp-player-badge-matrix solo-badge-matrix">
            <thead>
              <tr>
                <th className="mp-ascension-sticky">Tier</th>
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
              {SOLO_BADGE_TIERS.map((tier) => (
                <tr key={tier}>
                  <th scope="row" className={`mp-ascension-sticky rarity ${tier}`}>
                    {TIER_LABEL[tier]}
                  </th>
                  {matrix.badgeIds.map((badgeId) => {
                    const count = soloBadgeTierCount(matrix, badgeId, tier);
                    return (
                      <td
                        key={badgeId}
                        className={`num mp-badge-matrix-cell${
                          mode === "proportion"
                            ? " mp-badge-matrix-cell--proportion"
                            : ""
                        }`}
                      >
                        {count > 0 ? (
                          formatBadgeMatrixValue(
                            count,
                            mode,
                            matrix.runCount,
                          )
                        ) : (
                          <span className="muted">—</span>
                        )}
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