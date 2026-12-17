#!/usr/bin/env python3
"""Apply Godot res://shaders/hsv.gdshader (canvas_item) to an RGBA image."""
from __future__ import annotations

import math
import sys

import numpy as np
from PIL import Image

RGB_TO_YIQ = np.array(
    [
        [0.2989, 0.5959, 0.2115],
        [0.5870, -0.2774, -0.5229],
        [0.1140, -0.3216, 0.3114],
    ],
    dtype=np.float64,
)
YIQ_TO_RGB = np.linalg.inv(RGB_TO_YIQ)


def apply_godot_hsv(
    rgba: np.ndarray,
    h: float,
    s: float,
    v: float,
) -> np.ndarray:
    """rgba: float32/float64 HxWx4, 0..1. Returns same shape."""
    out = rgba.copy()
    rgb = out[..., :3]
    alpha = out[..., 3:4]

    yiq = rgb @ RGB_TO_YIQ.T
    hue = (1.0 - h) * (2.0 * math.pi)
    cos_h = math.cos(hue)
    sin_h = math.sin(hue)
    hue_shift = np.array(
        [
            [1.0, 0.0, 0.0],
            [0.0, cos_h, -sin_h],
            [0.0, sin_h, cos_h],
        ],
        dtype=np.float64,
    )
    yiq = yiq @ hue_shift.T

    sat_shift = np.diag([1.0, s, s]).astype(np.float64)
    yiq = yiq @ sat_shift.T

    yiq = yiq * v
    rgb = np.clip(yiq @ YIQ_TO_RGB.T, 0.0, 1.0)
    return np.concatenate([rgb, alpha], axis=-1)


def tint_png(
    in_path: str,
    out_path: str,
    h: float,
    s: float,
    v: float,
) -> None:
    im = Image.open(in_path).convert("RGBA")
    arr = np.asarray(im, dtype=np.float64) / 255.0
    tinted = apply_godot_hsv(arr, h, s, v)
    out = Image.fromarray(
        np.clip(tinted * 255.0, 0, 255).astype(np.uint8),
        mode="RGBA",
    )
    out.save(out_path, optimize=True)


def main() -> None:
    if len(sys.argv) != 6:
        print(
            "usage: godot_hsv_tint.py <in.png> <out.png> <h 0-1> <s> <v>",
            file=sys.stderr,
        )
        raise SystemExit(2)
    _, inp, outp, hs, ss, vs = sys.argv
    tint_png(inp, outp, float(hs), float(ss), float(vs))


if __name__ == "__main__":
    main()