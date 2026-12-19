"""The far-ground horizon per frame, measured from the rendered world pass. numpy + PIL only.

    python3 blender/scripts/export_horizon.py [--version v001]

The clay ground beyond the lamp's reach renders opaque and near black (about 8/255), darker than the painted
void above it (about 26/255): a hard dark band at the horizon. A mist pass would fade it in the render; this
prototype has none (ART_DIRECTION.md section 27, M4 status). Remotion lifts that band to VOID with a 'lighten'
layer instead, which leaves anything brighter than the void (the ball, the lit ground) as it is.

For each world frame this measures, in the 20-120 px and W-120..W-20 px edge columns (clear of the ball and the
strip), the first row that is opaque (top) and the first row below it brighter than LIT (lit), as medians per side.
Rows are scaled to 1080.

The lift colour is the sky just above the horizon as Remotion composites it: the void plate (PLATE) screened with
the volume pass (the air), its median over the rows 8-40 px (at 1080) above the horizon. The ground is a holdout in
the volume pass, so below the horizon the air adds less; the band is lifted to the sky's level.

Writes remotion/public/exp01/blender/<version>/horizon.json:
    {"height": 1080, "frames": {"<f>": [topLeft, topRight, litLeft, litRight, r, g, b]}}
"""
from __future__ import annotations

import argparse
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
LIT = 24.0  # premultiplied luminance, 0-255: about the void's own level
PLATE = np.array([18.6, 15.3, 12.5])  # VoidPlate as rendered (VOID #0E0B09, mottle), measured off a composite


def sky(path: str, top_1080: float) -> list[float]:
    v = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
    s = v.shape[0] / 1080.0
    y0, y1 = max(int((top_1080 - 40) * s), 0), max(int((top_1080 - 8) * s), 1)
    vol = np.median(v[y0:y1].reshape(-1, 3), axis=0)
    out = 255.0 - (255.0 - PLATE) * (255.0 - vol) / 255.0
    return [round(float(c), 1) for c in out]


def measure(path: str) -> tuple[list[float], int]:
    w = np.asarray(Image.open(path).convert("RGBA"), dtype=np.float32)
    h, width = w.shape[:2]
    a = w[..., 3] / 255.0
    lum = w[..., :3].mean(-1) * a
    sides = []
    for xs in (range(20, 120, 4), range(width - 120, width - 20, 4)):
        tops, lits = [], []
        for x in xs:
            col = a[:, x] > 0.5
            if not col.any():
                continue
            top = int(np.argmax(col))
            below = lum[top:, x] > LIT
            lit = top + int(np.argmax(below)) if below.any() else h
            tops.append(top)
            lits.append(lit)
        sides.append((float(np.median(tops)), float(np.median(lits))) if tops else (float(h), float(h)))
    scale = 1080.0 / h
    (tl, ll), (tr, lr) = sides
    return [round(v * scale, 1) for v in (tl, tr, ll, lr)], h


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", default="v001")
    args = ap.parse_args()
    base = os.path.join(PROJECT, "remotion", "public", "exp01", "blender", args.version)
    world = os.path.join(base, "world")
    frames = {}
    for name in sorted(os.listdir(world)):
        if name.startswith("world_") and name.endswith(".png"):
            f = int(name[6:10])
            rows, _ = measure(os.path.join(world, name))
            vol = os.path.join(base, "volume", f"volume_{f:04d}.png")
            frames[str(f)] = rows + sky(vol, (rows[0] + rows[1]) / 2)
    with open(os.path.join(base, "horizon.json"), "w") as fh:
        json.dump({"height": 1080, "frames": frames}, fh)
    print(f"horizon.json: {len(frames)} frames")


if __name__ == "__main__":
    main()
