import raw from "./badgeLocalizationEng.json";
import { formatBadgeLabel } from "./badges";

const strings = raw as Record<string, string>;

const TIERS = ["bronze", "silver", "gold"] as const;

/** Plain text for tooltips (strip MegaCrit color tags, keep inner words). */
export function stripBadgeBbcode(text: string): string {
  return text
    .replace(/\[(?:gold|blue|red)\]/gi, "")
    .replace(/\[\/(?:gold|blue|red)\]/gi, "")
    .replace(/\\n/g, "\n")
    .trim();
}

export type BadgeTooltipContent = {
  title: string;
  lines: string[];
};

export function badgeTooltipContent(badgeId: string): BadgeTooltipContent {
  const id = badgeId.toUpperCase();
  const title =
    strings[`${id}.title`] ??
    strings[`${id}.bronzeTitle`] ??
    formatBadgeLabel(id);

  const lines: string[] = [];
  const base = strings[`${id}.description`];
  if (base) lines.push(stripBadgeBbcode(base));

  for (const tier of TIERS) {
    const desc = strings[`${id}.${tier}Description`];
    if (!desc) continue;
    const tierTitle = strings[`${id}.${tier}Title`] ?? tier;
    lines.push(`${tierTitle}: ${stripBadgeBbcode(desc)}`);
  }

  if (lines.length === 0) {
    lines.push("Co-op post-game badge.");
  }

  return { title, lines };
}

export function badgeTooltipText(badgeId: string): string {
  const { title, lines } = badgeTooltipContent(badgeId);
  return [title, ...lines].join("\n\n");
}

/** Badges with separate bronze / silver / gold award tiers in-game. */
export function badgeHasRarityTiers(badgeId: string): boolean {
  const id = badgeId.toUpperCase();
  return Boolean(
    strings[`${id}.bronzeTitle`] ?? strings[`${id}.bronzeDescription`],
  );
}