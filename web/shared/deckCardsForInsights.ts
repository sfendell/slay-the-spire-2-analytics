import {
  CARD_POOLS,
  filterDeckCardsByPools,
  type CardPool,
} from "./cardCategories";
import { deckCardsForAnalytics } from "./startingCards";

export function deckCardsForInsights(
  cardIds: string[],
  selectedPools: Set<CardPool>,
): string[] {
  const picked = deckCardsForAnalytics(cardIds);
  if (selectedPools.size >= CARD_POOLS.length) return picked;
  return filterDeckCardsByPools(picked, selectedPools);
}