import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  aggregateRunBadges,
  dominantRarity,
  formatBadgeLabel,
} from "../shared/badges";
import { uniqueCoopSteamIds } from "../shared/coopPartners";
import {
  partnerAscensionMatrix,
  runsMissingPartnerIds,
  sanitizeProfilePlayerIds,
} from "../shared/partnerAscension";
import { steamDisplayName, steamProfileUrl } from "../shared/steamDisplayNames";
import type { SteamIdNameMap } from "../shared/steamDisplayNames";
import type { RunSummary } from "./types";
import { CompactRunSummary } from "./CompactRunSummary";
import { GameIcon } from "./GameIcon";
import { coopBadgeIconUrl } from "./gameIcons";
import {
  readCachedSteamDisplayNames,
  resolveSteamDisplayNames,
} from "./steamNames";

type MultiplayerStatsProps = {
  runs: RunSummary[];
  profilePlayerIds: string[];
};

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

  const steamIdsToResolve = useMemo(
    () => uniqueCoopSteamIds(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  useEffect(() => {
    if (!steamIdsToResolve.length) return;
    void resolveSteamDisplayNames(steamIdsToResolve).then(setSteamNames);
  }, [steamIdsToResolve]);

  const badges = useMemo(() => aggregateRunBadges(runs), [runs]);

  const { rows: partnerRows, ascensions } = useMemo(
    () => partnerAscensionMatrix(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  const missingPartnerIds = useMemo(() => runsMissingPartnerIds(runs), [runs]);

  const summary = useMemo(() => {
    let wins = 0;
    let losses = 0;
    for (const r of runs) {
      if (r.win && !r.wasAbandoned) wins += 1;
      else losses += 1;
    }
    return { wins, losses };
  }, [runs]);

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
    <main className="panel mp-page">
      <header className="mp-header">
        <h2>Multiplayer statistics</h2>
        <CompactRunSummary wins={summary.wins} losses={summary.losses} />
      </header>

      {missingPartnerIds > 0 && (
        <p className="lift-warning">
          {missingPartnerIds} co-op run(s) are missing partner ids. Re-import your
          history folder so friends show up ({" "}
          <strong>Import run history → Choose folder</strong>).
        </p>
      )}

      {partnerRows.length === 0 ? (
        <p className="hint">
          No co-op partners in these runs yet. If you have multiplayer saves,
          re-import your <code>history</code> folder — partner ids are parsed
          from each <code>.run</code> file.
        </p>
      ) : (
        <section className="mp-section mp-ascension-section">
          <h3>Win rate with friends by ascension</h3>
          <PartnerAscensionTable
            rows={partnerRows}
            ascensions={ascensions}
            steamNames={steamNames}
          />
        </section>
      )}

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
                  <GameIcon
                    className="mp-badge-icon"
                    src={coopBadgeIconUrl(row.id)}
                    alt={formatBadgeLabel(row.id)}
                  />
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
                        <span className="rarity silver">{row.silver} silver</span>
                      )}
                      {row.bronze > 0 && (
                        <span className="rarity bronze">{row.bronze} bronze</span>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

function PartnerAscensionTable({
  rows,
  ascensions,
  steamNames,
}: {
  rows: ReturnType<typeof partnerAscensionMatrix>["rows"];
  ascensions: number[];
  steamNames: SteamIdNameMap;
}) {
  return (
    <div className="matrix-scroll">
      <table className="matrix mp-ascension-matrix">
        <thead>
          <tr>
            <th className="mp-ascension-sticky">Friend</th>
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
            <tr key={row.steamId}>
              <th scope="row" className="mp-ascension-sticky">
                <a
                  href={steamProfileUrl(row.steamId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {steamDisplayName(row.steamId, steamNames)}
                </a>
                <span className="muted mp-partner-total">
                  {" "}
                  · {row.totals.runsTogether} runs
                </span>
              </th>
              <td className="num">
                <AscensionCell
                  wins={row.totals.wins}
                  losses={row.totals.losses}
                />
              </td>
              {ascensions.map((a) => {
                const cell = row.byAscension.get(a);
                if (!cell || cell.total === 0) {
                  return (
                    <td key={a} className="num mp-ascension-empty">
                      —
                    </td>
                  );
                }
                return (
                  <td key={a} className="num">
                    <AscensionCell wins={cell.wins} losses={cell.losses} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AscensionCell({ wins, losses }: { wins: number; losses: number }) {
  const total = wins + losses;
  const rate = total > 0 ? wins / total : 0;
  const pctLabel = total > 0 ? `${Math.round(rate * 100)}%` : "—";
  const warmth = Math.round(rate * 100);
  return (
    <div
      className="mp-ascension-cell"
      style={{ "--mp-rate": `${warmth}%` } as CSSProperties}
      title={`${wins}W · ${losses}L`}
    >
      <span className="mp-ascension-pct">{pctLabel}</span>
      <span className="mp-ascension-wl muted">
        {wins}–{losses}
      </span>
    </div>
  );
}