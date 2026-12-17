#!/usr/bin/env python3
"""Composite run-history boss + outline like NTopBarBossIcon (44×44)."""
from __future__ import annotations

import sys
from PIL import Image


def crop_center_square(im: Image.Image) -> Image.Image:
    w, h = im.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    return im.crop((left, top, left + side, top + side))


def composite_top_bar(fill_path: str, outline_path: str, dest_path: str, size: int = 44) -> None:
    fill = crop_center_square(Image.open(fill_path).convert("RGBA"))
    outline = crop_center_square(Image.open(outline_path).convert("RGBA"))
    fill = fill.resize((size, size), Image.Resampling.LANCZOS)
    outline = outline.resize((size, size), Image.Resampling.LANCZOS)

    # top_bar.tscn: Outline modulate ≈ (0,0,0,0.176)
    outline_px = outline.load()
    for y in range(size):
        for x in range(size):
            r, g, b, a = outline_px[x, y]
            outline_px[x, y] = (0, 0, 0, int(a * 0.176))

    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.alpha_composite(outline)
    out.alpha_composite(fill)
    out.save(dest_path)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print(
            "usage: composite_top_bar_boss.py <fill.png> <outline.png> <out.png>",
            file=sys.stderr,
        )
        sys.exit(1)
    composite_top_bar(sys.argv[1], sys.argv[2], sys.argv[3])