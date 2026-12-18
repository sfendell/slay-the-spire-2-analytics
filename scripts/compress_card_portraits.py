#!/usr/bin/env python3
"""Resize card portraits for tooltips and save as opaque WebP (major size reduction)."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CARDS = ROOT / "web/public/assets/cards"
MAX_SIZE = 200
WEBP_QUALITY = 70
BG = (32, 28, 24)


def compress_one(src: Path) -> int:
    out = src.with_suffix(".webp")
    im = Image.open(src)
    im.load()
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    im.thumbnail((MAX_SIZE, MAX_SIZE), Image.Resampling.LANCZOS)
    flat = Image.new("RGB", im.size, BG)
    flat.paste(im, mask=im.split()[3])
    flat.save(out, "WEBP", quality=WEBP_QUALITY, method=6)
    saved = src.stat().st_size
    src.unlink()
    return saved - out.stat().st_size


def main() -> None:
    if not CARDS.is_dir():
        print(f"No card dir at {CARDS}", file=sys.stderr)
        sys.exit(0)

    pngs = sorted(CARDS.rglob("*.png"))
    if not pngs:
        print("No card PNGs to compress.")
        return

    bytes_saved = 0
    ok = 0
    for png in pngs:
        try:
            bytes_saved += compress_one(png)
            ok += 1
        except OSError as e:
            print(f"SKIP {png}: {e}", file=sys.stderr)

    webp_bytes = sum(p.stat().st_size for p in CARDS.rglob("*.webp"))
    print(f"Compressed {ok} portraits → WebP (max {MAX_SIZE}px, q={WEBP_QUALITY}), ~{webp_bytes / 1e6:.1f} MB total")


if __name__ == "__main__":
    main()