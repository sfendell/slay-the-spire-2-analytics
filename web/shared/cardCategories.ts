import rawCatalog from "./cardCategories.json";
import { CARD_POOLS, type CardPool } from "./buildCardCategoryCatalog";

export { CARD_POOLS, type CardPool };

const catalog = rawCatalog as {
  byCardId: Record<string, CardPool | null>;
  bySlug: Record<string, CardPool | null>;
  portraitFolderByCardId?: Record<string, string | null>;
  portraitFolderBySlug?: Record<string, string | null>;
};

export function cardIdToSlug(cardId: string): string {
  return cardId.replace(/^CARD\./, "").toLowerCase();
}

export function cardPoolForId(cardId: string): CardPool | null {
  return (
    catalog.byCardId[cardId] ??
    catalog.bySlug[cardIdToSlug(cardId)] ??
    null
  );
}

/** Disk folder under `assets/cards/` for portraits (works for curse / status / event too). */
export function portraitFolderForId(cardId: string): string | null {
  const norm = cardId.startsWith("CARD.") ? cardId : `CARD.${cardId}`;
  const slug = cardIdToSlug(norm);
  return (
    catalog.portraitFolderByCardId?.[norm] ??
    catalog.portraitFolderBySlug?.[slug] ??
    cardPoolForId(norm)
  );
}

export function formatCardPoolLabel(pool: CardPool): string {
  switch (pool) {
    case "colorless":
      return "Colorless";
    case "event":
      return "Event";
    case "ironclad":
      return "Ironclad";
    case "silent":
      return "Silent";
    case "defect":
      return "Defect";
    case "necrobinder":
      return "Necrobinder";
    case "regent":
      return "Regent";
    case "fool":
      return "Fool";
    default:
      return pool;
  }
}

export function allCardPoolsSet(): Set<CardPool> {
  return new Set(CARD_POOLS);
}

export function filterDeckCardsByPools(
  cardIds: string[],
  selectedPools: Set<CardPool>,
): string[] {
  if (selectedPools.size >= CARD_POOLS.length) return cardIds;
  return cardIds.filter((id) => {
    const pool = cardPoolForId(id);
    return pool != null && selectedPools.has(pool);
  });
}