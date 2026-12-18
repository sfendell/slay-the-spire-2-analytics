import {
  cardIdToSlug,
  cardPoolForId,
  portraitFolderForId,
} from "./cardCategories";

/**
 * Deck / save ids that no longer match portrait filenames in the .pck
 * (renames, or one logical card with multiple art assets).
 */
function slugToCardKey(slug: string): string {
  return slug.toUpperCase();
}

const PORTRAIT_SLUG_ALIASES: Record<string, string> = {
  mad_science: "mad_science_skill",
  follow_through: "sidestep",
  scare: "sidestep",
};

export function portraitSlugForCardId(cardId: string): string {
  const norm = cardId.startsWith("CARD.") ? cardId : `CARD.${cardId}`;
  const slug = cardIdToSlug(norm);
  return PORTRAIT_SLUG_ALIASES[slug] ?? slug;
}

export function portraitFolderForCardPortrait(cardId: string): string | null {
  const norm = cardId.startsWith("CARD.") ? cardId : `CARD.${cardId}`;
  const portraitSlug = portraitSlugForCardId(norm);
  if (portraitSlug !== cardIdToSlug(norm)) {
    return (
      portraitFolderForId(`CARD.${slugToCardKey(portraitSlug)}`) ??
      cardPoolForId(`CARD.${slugToCardKey(portraitSlug)}`)
    );
  }
  return portraitFolderForId(norm) ?? cardPoolForId(norm);
}