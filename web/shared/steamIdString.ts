/** Solo runs use numeric id 1 in save files; Steam co-op uses 64-bit string ids. */
export const SOLO_PLAYER_ID = "1";

/** JSON.parse rounds Steam ids — quote them before parsing. */
export function quoteSteamIdsInRunJson(text: string): string {
  return text.replace(/"id"\s*:\s*(\d{16,})/g, '"id":"$1"');
}

export function isLikelySteamId(
  id: string | number | undefined | null,
): id is string {
  if (id == null) return false;
  const s = typeof id === "string" ? id : String(id);
  return s.length >= 16 && /^\d+$/.test(s);
}

export function normalizePlayerId(id: string | number): string {
  return typeof id === "string" ? id : String(id);
}

export function idsEqual(
  a: string | number | undefined,
  b: string | number | undefined,
): boolean {
  if (a == null || b == null) return false;
  return normalizePlayerId(a) === normalizePlayerId(b);
}