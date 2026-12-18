import raw from "./cardLocalizationEng.json";
import {
  renderCardDescription,
  type RenderCardDescriptionOptions,
} from "./cardDescriptionRender";

const strings = raw as Record<string, string>;

export function cardTitle(cardId: string): string {
  const key = cardKeyFromId(cardId);
  return strings[`${key}.title`] ?? formatFallbackTitle(key);
}

export function cardDescription(cardId: string): string {
  const key = cardKeyFromId(cardId);
  return strings[`${key}.description`] ?? "";
}

export function cardDescriptionResolved(
  cardId: string,
  options?: RenderCardDescriptionOptions,
): string {
  return renderCardDescription(cardId, cardDescription(cardId), options);
}

function cardKeyFromId(cardId: string): string {
  return cardId.replace(/^CARD\./, "");
}

function formatFallbackTitle(key: string): string {
  return key
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Split MegaCrit-style `[gold]…[/gold]` into React-friendly segments. */
export type CardTextSegment = { text: string; gold?: boolean };

export function parseCardDescription(text: string): CardTextSegment[] {
  const out: CardTextSegment[] = [];
  const re = /\[gold\]([\s\S]*?)\[\/gold\]/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      out.push({ text: text.slice(last, m.index) });
    }
    out.push({ text: m[1]!, gold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}