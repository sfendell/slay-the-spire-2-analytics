import { type CardPool } from "./cardCategories";
import {
  portraitFolderForCardPortrait,
  portraitSlugForCardId,
} from "./cardPortraitPaths";

export type CardFrameKind = "attack" | "skill" | "power";

const assetBase = `${import.meta.env.BASE_URL}assets/`;

export function normalizeCardId(id: string): string {
  return id.startsWith("CARD.") ? id : `CARD.${id}`;
}

function cardKey(id: string): string {
  return normalizeCardId(id).replace(/^CARD\./, "");
}

/** Best-effort frame type from card id (full card chrome, not portrait-only). */
export function cardFrameKind(cardId: string): CardFrameKind {
  const key = cardKey(cardId).toUpperCase();
  if (
    key.includes("STRIKE") ||
    key.includes("BASH") ||
    key.includes("ANGER") ||
    key.includes("ATTACK")
  ) {
    return "attack";
  }
  if (
    key.endsWith("_FORM") ||
    key.includes("ECHO") ||
    key.includes("AFTERIMAGE") ||
    key.includes("BARRICADE") ||
    key.includes("CORRUPTION") ||
    key.includes("RUPTURE") ||
    key.includes("MULTICAST")
  ) {
    return "power";
  }
  return "skill";
}

export function cardUiAssetUrl(file: string): string {
  return `${assetBase}card-ui/${file}`;
}

export function cardFrameUrl(kind: CardFrameKind): string {
  return cardUiAssetUrl(`card_frame_${kind}_s.png`);
}

export function cardPortraitBorderUrl(kind: CardFrameKind): string {
  return cardUiAssetUrl(`card_portrait_border_${kind}_s.png`);
}

export function energyIconUrl(pool: CardPool | null): string {
  switch (pool) {
    case "ironclad":
      return cardUiAssetUrl("energy_ironclad.png");
    case "silent":
      return cardUiAssetUrl("energy_silent.png");
    case "defect":
      return cardUiAssetUrl("energy_defect.png");
    case "necrobinder":
      return cardUiAssetUrl("energy_necrobinder.png");
    case "regent":
      return cardUiAssetUrl("energy_regent.png");
    case "colorless":
    case "event":
      return cardUiAssetUrl("energy_colorless.png");
    case "fool":
      return cardUiAssetUrl("energy_colorless.png");
    default:
      return cardUiAssetUrl("energy_colorless.png");
  }
}

export function cardPortraitUrl(cardId: string): string | null {
  const folder = portraitFolderForCardPortrait(normalizeCardId(cardId));
  if (!folder) return null;
  const slug = portraitSlugForCardId(normalizeCardId(cardId));
  return `${assetBase}cards/${folder}/${slug}.webp`;
}

export { cardKey };