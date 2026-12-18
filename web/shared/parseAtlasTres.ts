/** Parse Godot AtlasTexture `.tres` region line. */
export function parseAtlasRegion(tresText: string): {
  x: number;
  y: number;
  w: number;
  h: number;
} | null {
  const m = tresText.match(
    /region\s*=\s*Rect2\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\)/,
  );
  if (!m) return null;
  return {
    x: Number(m[1]),
    y: Number(m[2]),
    w: Number(m[3]),
    h: Number(m[4]),
  };
}