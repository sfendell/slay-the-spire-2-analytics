import raw from "./cardStats.json";

export type CardStatsEntry = {
  id: string;
  energy: number;
  starCost: number | null;
  vars: Record<string, number>;
  varsUpgraded: Record<string, number>;
};

const byKey = raw as Record<string, CardStatsEntry>;

export function cardStatsKey(cardId: string): string {
  return cardId.replace(/^CARD\./, "").toUpperCase();
}

export function cardStatsForId(cardId: string): CardStatsEntry | undefined {
  return byKey[cardStatsKey(cardId)];
}