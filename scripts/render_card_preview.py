#!/usr/bin/env python3
"""Rasterize a full card preview (frame + portrait + text) to a PNG."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
CARD_UI = WEB / "public/assets/card-ui"
CARDS = WEB / "public/assets/cards"
LOC = WEB / "shared/cardLocalizationEng.json"


def card_key(card_id: str) -> str:
    return card_id.replace("CARD.", "")


def load_text(card_id: str) -> tuple[str, str]:
    data = json.loads(LOC.read_text(encoding="utf-8"))
    key = card_key(card_id)
    return data[f"{key}.title"], data[f"{key}.description"]


def strip_tags(text: str) -> str:
    return re.sub(r"\[/?gold\]", "", text)


def resolve_description(card_id: str, raw: str) -> str:
    """Resolve {Damage:diff()}-style tokens via the TS renderer (needs cardStats.json)."""
    try:
        out = subprocess.check_output(
            [
                "npx",
                "tsx",
                "-e",
                f"""
import {{ cardDescriptionResolved }} from './shared/cardLocalization.ts';
const id = {card_id!r};
console.log(cardDescriptionResolved(id.startsWith('CARD.') ? id : `CARD.${{id}}`));
""",
            ],
            cwd=WEB,
            text=True,
            stderr=subprocess.DEVNULL,
        )
        return strip_tags(out.strip())
    except (subprocess.CalledProcessError, FileNotFoundError):
        return strip_tags(raw)


def frame_kind(card_id: str) -> str:
    k = card_key(card_id).upper()
    if "STRIKE" in k or k == "BASH":
        return "attack"
    return "skill"


def pool_for(card_id: str) -> str:
    data = json.loads((WEB / "shared/cardCategories.json").read_text())
    pool = data["byCardId"].get(card_id) or data["byCardId"].get(
        card_id if card_id.startswith("CARD.") else f"CARD.{card_id}"
    )
    return pool or "defect"


def main() -> None:
    card_id = sys.argv[1] if len(sys.argv) > 1 else "CARD.HIBERNATE"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else WEB / "public/assets/card-ui/demo-hibernate.png"

    kind = frame_kind(card_id)
    pool = pool_for(card_id)
    slug = card_key(card_id).lower()

    w, h = 598, 844
    base = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    frame = Image.open(CARD_UI / f"card_frame_{kind}_s.png").convert("RGBA")
    base.alpha_composite(frame.resize((w, h)))

    portrait_path = CARDS / pool / f"{slug}.png"
    if portrait_path.is_file():
        border = Image.open(CARD_UI / f"card_portrait_border_{kind}_s.png").convert("RGBA")
        px, py, pw, ph = int(0.105 * w), int(0.155 * h), int(0.775 * w), int(0.39 * h)
        border = border.resize((pw, ph))
        base.alpha_composite(border, (px, py))
        art = Image.open(portrait_path).convert("RGBA")
        inner = (int(px + 0.04 * pw), int(py + 0.05 * ph), int(0.92 * pw), int(0.88 * ph))
        art = art.resize((inner[2], inner[3]), Image.Resampling.LANCZOS)
        base.alpha_composite(art, (inner[0], inner[1]))

    banner = Image.open(CARD_UI / "card_banner.png").convert("RGBA")
    bw = int(0.84 * w)
    bh = int(banner.height * (bw / banner.width))
    banner = banner.resize((bw, bh))
    base.alpha_composite(banner, (int(0.08 * w), int(0.075 * h)))

    energy_name = f"energy_{pool if pool in ('defect', 'ironclad', 'silent', 'necrobinder', 'regent') else 'colorless'}.png"
    energy = Image.open(CARD_UI / energy_name).convert("RGBA")
    ew = int(0.16 * w)
    energy = energy.resize((ew, ew))
    base.alpha_composite(energy, (int(0.03 * w), int(0.025 * h)))

    draw = ImageDraw.Draw(base)
    title, desc = load_text(card_id)
    try:
        font_b = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 28)
        font_r = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 22)
    except OSError:
        font_b = ImageFont.load_default()
        font_r = font_b

    draw.text((w // 2, int(0.545 * h)), title, fill=(244, 233, 200, 255), font=font_b, anchor="mm")
    clean = resolve_description(card_id, desc)
    draw.multiline_text(
        (int(0.1 * w), int(0.61 * h)),
        clean,
        fill=(230, 220, 200, 255),
        font=font_r,
        spacing=6,
    )

    out.parent.mkdir(parents=True, exist_ok=True)
    base.convert("RGB").save(out, "PNG")
    print(out)


if __name__ == "__main__":
    main()