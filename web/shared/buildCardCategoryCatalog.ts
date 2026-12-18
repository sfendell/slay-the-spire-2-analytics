type PckLike = { getEntries(): Array<{ getPath(): string }> };

/** Playable card pools used for Insights filters (not curse/status/token/quest). */
export const CARD_POOLS = [
  "colorless",
  "event",
  "ironclad",
  "silent",
  "defect",
  "necrobinder",
  "regent",
  "fool",
] as const;

export type CardPool = (typeof CARD_POOLS)[number];

const PORTRAIT_PATH =
  /^images\/packed\/card_portraits\/([^/]+)\/(?:beta\/)?([a-z0-9_]+)\.png\.import$/;

const POOL_SET = new Set<string>(CARD_POOLS);

/** Same id in two portrait folders — tie-break when slug suffix does not decide. */
const SLUG_POOL_OVERRIDES: Record<string, CardPool> = {
  scavenge: "defect",
};

function slugToCardId(slug: string): string {
  return `CARD.${slug.toUpperCase()}`;
}

export function resolveCardPool(
  slug: string,
  folders: Iterable<string>,
): CardPool | null {
  const eight = [...new Set(folders)].filter((f): f is CardPool =>
    POOL_SET.has(f),
  );
  if (eight.length === 1) return eight[0]!;
  if (eight.length > 1) {
    const override = SLUG_POOL_OVERRIDES[slug];
    if (override && eight.includes(override)) return override;
    for (const pool of eight) {
      if (slug.endsWith(`_${pool}`)) return pool;
    }
    const chars = eight.filter((p) => p !== "colorless" && p !== "event");
    if (chars.length === 1) return chars[0]!;
    return null;
  }
  return null;
}

export type CardCategoryCatalog = {
  generatedAt: string;
  source: string;
  byCardId: Record<string, CardPool | null>;
  bySlug: Record<string, CardPool | null>;
};

export function buildCardCategoryCatalog(
  pck: PckLike,
  source: string,
): CardCategoryCatalog {
  const bySlugFolders = new Map<string, Set<string>>();

  for (const entry of pck.getEntries()) {
    const path = entry.getPath();
    const m = path.match(PORTRAIT_PATH);
    if (!m) continue;
    const folder = m[1]!;
    const slug = m[2]!;
    if (!bySlugFolders.has(slug)) bySlugFolders.set(slug, new Set());
    bySlugFolders.get(slug)!.add(folder);
  }

  const bySlug: Record<string, CardPool | null> = {};
  const byCardId: Record<string, CardPool | null> = {};

  for (const [slug, folders] of bySlugFolders) {
    const pool = resolveCardPool(slug, folders);
    bySlug[slug] = pool;
    byCardId[slugToCardId(slug)] = pool;
  }

  return {
    generatedAt: new Date().toISOString(),
    source,
    byCardId,
    bySlug,
  };
}