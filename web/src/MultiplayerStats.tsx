import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  aggregateRunBadges,
  dominantRarity,
  formatBadgeLabel,
} from "../shared/badges";
import {
  bestAndWorstPartners,
  coopPartnerStats,
  partnersRankedByWinRate,
  uniqueCoopSteamIds,
} from "../shared/coopPartners";
import {
  partnerAscensionMatrix,
  runsMissingPartnerIds,
  sanitizeProfilePlayerIds,
} from "../shared/partnerAscension";
import {
  formatProfilePlayersLine,
  primaryProfileDisplayName,
  steamDisplayName,
  steamProfileUrl,
} from "../shared/steamDisplayNames";
import type { SteamIdNameMap } from "../shared/steamDisplayNames";
import { isLikelySteamId } from "../shared/steamIdString";
import type { RunSummary } from "./types";
import { GameIcon } from "./GameIcon";
import { coopBadgeIconUrl } from "./gameIcons";
import {
  readCachedSteamDisplayNames,
  resolveSteamDisplayNames,
} from "./steamNames";
import { formatPct } from "./utils";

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

  const partners = useMemo(
    () => coopPartnerStats(runs, profilePlayerIds),
    [runs, profilePlayerIds],
  );

  const ranked = useMemo(() => partnersRankedByWinRate(partners), [partners]);
  const { best, worst } = useMemo(
    () => bestAndWorstPartners(partners),
    [partners],
  );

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
    return { wins, losses, total: runs.length };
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

  const displayName = primaryProfileDisplayName(profilePlayerIds, steamNames);
  const profileLine = formatProfilePlayersLine(profilePlayerIds, steamNames);
  const primarySteamId = profilePlayerIds.find(isLikelySteamId);
  const decided = summary.wins + summary.losses;

  return (
    <main className="panel mp-page">
      <header className="mp-header">
        <div>
          <h2>Multiplayer statistics</h2>
          <p className="hint mp-profile-hint">
            {displayName && primarySteamId ? (
              <a
                href={steamProfileUrl(primarySteamId)}
                target="_blank"
                rel="noreferrer"
              >
                {displayName}
              </a>
            ) : (
              "Your profile"
            )}{" "}
            <span className="muted">({profileLine})</span>
          </p>
        </div>
        <div className="stats-strip stats-strip-3 mp-header-stats">
          <div className="stat stat-accent">
            <span className="stat-label">Co-op runs</span>
            <span className="stat-value">{summary.total}</span>
          </div>
          <div className="stat stat-win">
            <span className="stat-label">Wins</span>
            <span className="stat-value">{summary.wins}</span>
          </div>
          <div className="stat stat-loss">
            <span className="stat-label">Win rate</span>
            <span className="stat-value">
              {formatPct(summary.wins, decided)}
            </span>
          </div>
        </div>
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
          <p className="hint small">
            Each cell is your lobby’s record when that friend was in the run.
            Color = win rate (ascension range here is always full — sidebar
            ascension slider does not apply on this tab).
          </p>
          <PartnerAscensionTable
            rows={partnerRows}
            ascensions={ascensions}
            steamNames={steamNames}
          />
        </section>
      )}

      <section className="mp-duo-cards">
        <PartnerHighlight
          title="Win with most"
          tone="win"
          partner={best}
          steamNames={steamNames}
          empty="Need at least 2 co-op runs with the same partner."
        />
        <PartnerHighlight
          title="Win with least"
          tone="loss"
          partner={worst}
          steamNames={steamNames}
          empty={
            ranked.length < 2
              ? "Need two or more partners with enough shared runs."
              : "Same partner tops both lists."
          }
        />
      </section>

      <section className="mp-section">
        <h3>Post-game badges</h3>
        <p className="hint small">
          Badges earned on your profile across filtered co-op runs. Re-import{" "}
          <code>.run</code> files if this section is empty.
        </p>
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
  const pctLabel = formatPct(wins, total);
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

function PartnerHighlight({
  title,
  tone,
  partner,
  steamNames,
  empty,
}: {
  title: string;
  tone: "win" | "loss";
  partner: ReturnType<typeof bestAndWorstPartners>["best"];
  steamNames: SteamIdNameMap;
  empty: string;
}) {
  return (
    <div className={`mp-partner-card mp-partner-card--${tone}`}>
      <span className="mp-partner-card-label">{title}</span>
      {!partner ? (
        <p className="muted mp-partner-card-empty">{empty}</p>
      ) : (
        <>
          <a
            className="mp-partner-card-name"
            href={steamProfileUrl(partner.steamId)}
            target="_blank"
            rel="noreferrer"
          >
            {steamDisplayName(partner.steamId, steamNames)}
          </a>
          <p className="mp-partner-card-stat">
            <strong>{formatPct(partner.wins, partner.wins + partner.losses)}</strong>
            <span className="muted">
              {" "}
              ({partner.wins}W–{partner.losses}L in {partner.runsTogether} runs)
            </span>
          </p>
        </>
      )}
    </div>
  );
}