"""Bake the bounce pulse (ART_DIRECTION.md sections 9, 18). numpy only: plain Python 3 or Blender's Python.

    python3 blender/scripts/bake_bounce.py [--spec exp01-kuwwirat/spec] [--out blender/cache]

Run after paint_strip.py (it reads textures/T_strip_paint.json). Writes cache/bounce.json: per frame 0-335, the
bounce the clay receives from the ball (bounce_math.bounce), divided by its mean over B3 (f168-228). 0 before the
ball has any wound strip; held at its last value through the stillness. build_scene.py keys L_bounce's energy as
world.lamp.bounceFallback.energyW x lamp(f) x flicker(f) x this value.

M3 found the natural bounce too weak to read (section 18's fallback): rendered at f228 with and without the strip
casting diffuse light, the clay under the ball changed by at most 3 of 255.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bounce_math import bounce  # noqa: E402
from cache_io import write_json  # noqa: E402
from spec_io import load_spec  # noqa: E402
from strip_math import StripRig  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))


def per_frame(b: dict, n_frames: int) -> list[float]:
    frames = {int(f): v["bounce"] for f, v in b["frames"].items()}
    mean = b["B3"]["mean"]
    out, last = [], 0.0
    for f in range(n_frames):
        if f in frames:
            last = frames[f] / mean
        elif frames and f < min(frames):
            last = 0.0
        out.append(round(last, 4))
    return out


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=None)
    p.add_argument("--out", default=os.path.join(ROOT, "cache"))
    p.add_argument("--paint", default=os.path.join(ROOT, "textures", "T_strip_paint.json"))
    args = p.parse_args(argv)
    spec = load_spec(args.spec)
    with open(args.paint, encoding="utf-8") as fh:
        paint = json.load(fh)
    b = bounce(spec, StripRig(spec), paint)
    n = spec["timeline"]["durationInFrames"]
    vals = per_frame(b, n)
    os.makedirs(args.out, exist_ok=True)
    write_json(os.path.join(args.out, "bounce.json"), {
        "$comment": "bake_bounce.py: bounce onto the clay from the ball, per frame, / its B3 mean. Drives L_bounce (section 18).",
        "B3": b["B3"], "perFrame": vals})
    print(f"bounce.json: {n} frames, B3 {b['B3']}, max {max(vals):.3f}")


if __name__ == "__main__":
    main()
