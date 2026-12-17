/**
 * Combat top-bar boss portrait (`NTopBarBossIcon` → `ImageHelper.GetRoomIconPath`).
 * Assets: `images/ui/run_history/{modelId.entry.toLowerCase()}.png` (+ `_outline`).
 */

/** ENCOUNTER tail (e.g. SOUL_FYSH_BOSS) → run_history slug (soul_fysh_boss). */
export function runHistoryBossSlugFromEncounterId(encounterId: string): string | null {
  if (!encounterId.startsWith("ENCOUNTER.")) return null;
  if (!encounterId.toUpperCase().endsWith("_BOSS")) return null;
  const tail = encounterId.slice(encounterId.lastIndexOf(".") + 1);
  return tail.toLowerCase();
}

/** @deprecated use runHistoryBossSlugFromEncounterId */
export function bossSlugFromEncounterId(encounterId: string): string | null {
  return runHistoryBossSlugFromEncounterId(encounterId);
}