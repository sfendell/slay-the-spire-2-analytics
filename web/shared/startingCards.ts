/** Cards that are part of the default deck, not picked during the run. */
const STARTER_CARD_IDS = new Set([
  "CARD.BASH",
  "CARD.SURVIVOR",
  "CARD.NEUTRALIZE",
  "CARD.ZAP",
  "CARD.DUALCAST",
  "CARD.VENERATE",
  "CARD.FALLING_STAR",
  "CARD.BODYGUARD",
  "CARD.UNLEASH",
  "CARD.FOOLISH_SHOT",
]);

export function isStartingCard(cardId: string): boolean {
  if (cardId.startsWith("CARD.STRIKE_")) return true;
  if (cardId.startsWith("CARD.DEFEND_")) return true;
  if (cardId === "CARD.ASCENDERS_BANE") return true;
  return STARTER_CARD_IDS.has(cardId);
}

export function deckCardsForAnalytics(cardIds: string[]): string[] {
  return cardIds.filter((id) => !isStartingCard(id));
}