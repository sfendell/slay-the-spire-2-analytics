/** Top-bar boss portrait paths under `images/map/placeholder/{slug}_boss_icon.png`. */

export type GodotHsv = { h: number; s: number; v: number };

/** Godot top_bar.tscn act-2 style values; tuned per act column. */
export const ACT_TOP_BAR_HSV: GodotHsv[] = [
  { h: 0.11, s: 2.4, v: 1.75 },
  { h: 0.463, s: 3.918, v: 2.0 },
  { h: 0.72, s: 2.85, v: 1.85 },
];

/** ENCOUNTER tail (after ENCOUNTER.) → asset slug. */
export const BOSS_ENCOUNTER_SLUG: Record<string, string> = {
  AEONGLASS_BOSS: "aeonglass",
  CEREMONIAL_BEAST_BOSS: "ceremonial_beast",
  KAISER_CRAB_BOSS: "kaiser_crab",
  KNOWLEDGE_DEMON_BOSS: "knowledge_demon",
  LAGAVULIN_MATRIARCH_BOSS: "lagavulin_matriarch",
  QUEEN_BOSS: "queen",
  SOUL_FYSH_BOSS: "soul_fysh",
  TEST_SUBJECT_BOSS: "test_subject",
  THE_INSATIABLE_BOSS: "the_insatiable",
  THE_KIN_BOSS: "the_kin",
  VANTOM_BOSS: "vantom",
  WATERFALL_GIANT_BOSS: "waterfall_giant",
};

/** Bosses using colored `boss_node_*.png` (no placeholder silhouette). */
export const BOSS_NODE_ONLY = new Set([
  "ceremonial_beast",
  "queen",
  "the_insatiable",
]);

export function bossSlugFromEncounterId(encounterId: string): string | null {
  if (!encounterId.startsWith("ENCOUNTER.")) return null;
  if (!encounterId.toUpperCase().endsWith("_BOSS")) return null;
  const tail = encounterId.slice(encounterId.lastIndexOf(".") + 1);
  return BOSS_ENCOUNTER_SLUG[tail] ?? null;
}