import { SOLO_PLAYER_ID, isLikelySteamId } from "./steamIdString";

export type SteamIdNameMap = Record<string, string>;

export function steamProfileUrl(steamId: string): string {
  return `https://steamcommunity.com/profiles/${steamId}`;
}

export function steamDisplayName(
  steamId: string,
  names: SteamIdNameMap,
): string {
  return names[steamId] ?? steamId;
}

export function formatProfilePlayerLabel(
  playerId: string,
  names: SteamIdNameMap,
): string {
  if (playerId === SOLO_PLAYER_ID) return "solo saves (player id 1)";
  const name = names[playerId];
  if (name) return `${name} (${playerId})`;
  return playerId;
}

export function formatProfilePlayersLine(
  profilePlayerIds: string[],
  names: SteamIdNameMap,
): string {
  const labels = profilePlayerIds.map((id) =>
    formatProfilePlayerLabel(id, names),
  );
  return labels.join(" · ");
}

export function primaryProfileDisplayName(
  profilePlayerIds: string[],
  names: SteamIdNameMap,
): string | null {
  for (const id of profilePlayerIds) {
    if (isLikelySteamId(id) && names[id]) return names[id];
  }
  for (const id of profilePlayerIds) {
    if (isLikelySteamId(id)) return null;
  }
  return null;
}