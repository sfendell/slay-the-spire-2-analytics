import type { SteamIdNameMap } from "../shared/steamDisplayNames";
import { isLikelySteamId } from "../shared/steamIdString";
import { bundledSteamNameMap } from "./bundledSteamNames";

const CACHE_KEY = "sts2-steam-display-names-v2";

const BUNDLED = bundledSteamNameMap();

type CacheBlob = Record<string, string>;

function loadCache(): SteamIdNameMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CacheBlob;
    const out: SteamIdNameMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (isLikelySteamId(k) && v) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function saveCache(map: SteamIdNameMap): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify(map));
}

function mergedCatalog(): SteamIdNameMap {
  return { ...BUNDLED, ...loadCache() };
}

function namesEndpoint(): string {
  const fromEnv = import.meta.env.VITE_STEAM_NAMES_URL as string | undefined;
  if (fromEnv?.trim()) return fromEnv.trim().replace(/\/$/, "");
  if (import.meta.env.DEV) return "/api/steam-names";
  return "";
}

export async function resolveSteamDisplayNames(
  steamIds: string[],
): Promise<SteamIdNameMap> {
  const merged = mergedCatalog();
  const need = [...new Set(steamIds.filter(isLikelySteamId))].filter(
    (id) => !merged[id],
  );
  if (!need.length) return merged;

  const base = namesEndpoint();
  if (!base) return merged;

  const next = { ...merged };
  for (let i = 0; i < need.length; i += 100) {
    const chunk = need.slice(i, i + 100);
    const url = `${base}?ids=${chunk.join(",")}`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        names?: Record<string, string>;
      };
      for (const [k, v] of Object.entries(data.names ?? {})) {
        if (isLikelySteamId(k) && v) next[k] = v;
      }
    } catch {
      break;
    }
  }

  const cacheOnly: SteamIdNameMap = { ...loadCache() };
  for (const [id, name] of Object.entries(next)) {
    if (!BUNDLED[id]) cacheOnly[id] = name;
  }
  saveCache(cacheOnly);
  return next;
}

export function readCachedSteamDisplayNames(): SteamIdNameMap {
  return mergedCatalog();
}