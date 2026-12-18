export type RunBadge = { id: string; rarity: string };

/** Save file id `DAMAGE_LEADER` → `badge_damage_leader.png` */
export function badgeAssetSlug(badgeId: string): string {
  return badgeId.toLowerCase().replaceAll("_", "_");
}

export function formatBadgeLabel(badgeId: string): string {
  return badgeId
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function parseBadgeDisplayString(entry: string): RunBadge | null {
  const m = entry.match(/^([A-Z0-9_]+)\s*(?:\((\w+)\))?$/i);
  if (!m) return null;
  return { id: m[1]!.toUpperCase(), rarity: m[2]?.toLowerCase() ?? "unknown" };
}

export function migrateRunBadges(
  display: string[] | undefined,
  structured: RunBadge[] | undefined,
): RunBadge[] {
  if (structured?.length) return structured;
  const out: RunBadge[] = [];
  for (const s of display ?? []) {
    const b = parseBadgeDisplayString(s);
    if (b) out.push(b);
  }
  return out;
}

export type BadgeAggregate = {
  id: string;
  total: number;
  bronze: number;
  silver: number;
  gold: number;
};

export function aggregateRunBadges(runs: { runBadges?: RunBadge[] }[]): BadgeAggregate[] {
  const map = new Map<string, BadgeAggregate>();
  for (const run of runs) {
    for (const b of run.runBadges ?? []) {
      let row = map.get(b.id);
      if (!row) {
        row = { id: b.id, total: 0, bronze: 0, silver: 0, gold: 0 };
        map.set(b.id, row);
      }
      row.total += 1;
      if (b.rarity === "bronze") row.bronze += 1;
      else if (b.rarity === "silver") row.silver += 1;
      else if (b.rarity === "gold") row.gold += 1;
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

const RARITY_RANK: Record<string, number> = {
  bronze: 0,
  silver: 1,
  gold: 2,
};

export function badgeRarityTone(rarity: string): string {
  return rarity in RARITY_RANK ? rarity : "unknown";
}

export function dominantRarity(row: BadgeAggregate): string {
  let best: "bronze" | "silver" | "gold" = "bronze";
  let n = row.bronze;
  if (row.silver > n) {
    best = "silver";
    n = row.silver;
  }
  if (row.gold > n) best = "gold";
  return best;
}