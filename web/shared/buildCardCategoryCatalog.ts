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

/** Portrait folder on disk for tooltips (includes curse / status / token / quest). */
const PORTRAIT_ONLY_FOLDERS = ["curse", "status", "token", "quest"] as const;

export function resolvePortraitFolder(
  slug: string,
  folders: Iterable<string>,
): string | null {
  const pool = resolveCardPool(slug, folders);
  if (pool) return pool;
  const set = new Set(folders);
  for (const f of PORTRAIT_ONLY_FOLDERS) {
    if (set.has(f)) return f;
  }
  if (set.has("event")) return "event";
  const only = [...set];
  return only.length === 1 ? only[0]! : null;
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
  portraitFolderByCardId: Record<string, string | null>;
  portraitFolderBySlug: Record<string, string | null>;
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
  const portraitFolderBySlug: Record<string, string | null> = {};
  const portraitFolderByCardId: Record<string, string | null> = {};

  for (const [slug, folders] of bySlugFolders) {
    const pool = resolveCardPool(slug, folders);
    const portraitFolder = resolvePortraitFolder(slug, folders);
    bySlug[slug] = pool;
    byCardId[slugToCardId(slug)] = pool;
    portraitFolderBySlug[slug] = portraitFolder;
    portraitFolderByCardId[slugToCardId(slug)] = portraitFolder;
  }

  return {
    generatedAt: new Date().toISOString(),
    source,
    byCardId,
    bySlug,
    portraitFolderByCardId,
    portraitFolderBySlug,
  };
}