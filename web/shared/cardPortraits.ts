const CHARACTER_PORTRAIT_FOLDER: Record<string, string> = {
  "CHARACTER.IRONCLAD": "ironclad",
  "CHARACTER.SILENT": "silent",
  "CHARACTER.DEFECT": "defect",
  "CHARACTER.NECROBINDER": "necrobinder",
  "CHARACTER.REGENT": "regent",
  "CHARACTER.FOOL": "fool",
};

const FALLBACK_PORTRAIT_FOLDERS = [
  "colorless",
  "curse",
  "status",
  "token",
  "event",
  "quest",
  "ironclad",
  "silent",
  "defect",
  "necrobinder",
  "regent",
  "fool",
] as const;

function cardSlug(cardId: string): string {
  const dot = cardId.lastIndexOf(".");
  const tail = dot >= 0 ? cardId.slice(dot + 1) : cardId;
  return tail.toLowerCase();
}

/** Ordered portrait paths to try (relative to `assets/cards/`). */
export function cardPortraitPaths(
  cardId: string,
  characterId?: string,
): string[] {
  const slug = cardSlug(cardId);
  const folders: string[] = [];
  const primary = characterId
    ? CHARACTER_PORTRAIT_FOLDER[characterId]
    : undefined;
  if (primary) folders.push(primary);
  for (const f of FALLBACK_PORTRAIT_FOLDERS) {
    if (!folders.includes(f)) folders.push(f);
  }
  return folders.map((folder) => `${folder}/${slug}.png`);
}