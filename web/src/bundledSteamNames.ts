import type { SteamIdNameMap } from "../shared/steamDisplayNames";
import catalog from "../shared/steamPlayerNames.json";

type CatalogFile = {
  fetchedAt?: string;
  source?: string;
  names: Record<string, string>;
};

/** Persona names baked into the app (from `npm run fetch-steam-names`). */
export function bundledSteamNameMap(): SteamIdNameMap {
  const file = catalog as CatalogFile;
  return { ...(file.names ?? {}) };
}