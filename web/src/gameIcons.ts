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

/**
 * Colored top-bar boss portrait (44px assets from map placeholder + Godot HSV, or boss_node).
 * @param actIndex 0-based act column (0 ⇒ Act 1 file suffix `_act1`).
 */
export function bossEncounterIconUrl(
  encounterId: string,
  actIndex?: number,
): string | null {
  const slug = bossSlugFromEncounterId(encounterId);
  if (!slug) return null;
  const act = actIndex != null && actIndex >= 0 ? actIndex + 1 : 1;
  return `${assetBase}bosses/${slug}_act${act}.png`;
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