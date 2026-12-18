/** Asset paths match `npm run extract-icons` output under public/assets/. */

import { bossSlugFromEncounterId } from "../shared/bossTopBar";

/** Vite `base` always ends with `/`; keep `assets/` as its own segment. */
const assetBase = `${import.meta.env.BASE_URL}assets/`;

function idTail(id: string): string {
  const dot = id.lastIndexOf(".");
  return dot >= 0 ? id.slice(dot + 1) : id;
}

/** RELIC.FOO_BAR → foo_bar */
export function relicSlug(relicId: string): string {
  return idTail(relicId).toLowerCase();
}

export function relicIconUrl(relicId: string): string {
  return `${assetBase}relics/${relicSlug(relicId)}.png`;
}

/** Post-game badge id e.g. `DAMAGE_LEADER` → game_over_screen art. */
export function coopBadgeIconUrl(badgeId: string): string {
  return `${assetBase}badges/${badgeId.toLowerCase()}.png`;
}

/**
 * Colored combat top-bar boss portrait (`ui/run_history/*_boss`, 44px composite).
 * Act column does not change the art (same as in-game `NTopBarBossIcon`).
 */
export function bossEncounterIconUrl(
  encounterId: string,
  _actIndex?: number,
): string | null {
  const slug = bossSlugFromEncounterId(encounterId);
  if (!slug) return null;
  return `${assetBase}bosses/${slug}.png`;
}

export type GameIconKind = "relic" | "boss";

export function iconUrlForGameId(
  id: string,
  kind: GameIconKind,
  actIndex?: number,
): string | null {
  if (kind === "relic" && id.startsWith("RELIC.")) return relicIconUrl(id);
  if (kind === "boss" && id.startsWith("ENCOUNTER.")) {
    return bossEncounterIconUrl(id, actIndex);
  }
  return null;
}