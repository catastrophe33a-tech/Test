"""Bake the dust (ART_DIRECTION.md section 20.7, 20.9). numpy only: plain Python 3 or Blender's Python.

    python3 blender/scripts/bake_dust.py [--spec exp01-kuwwirat/spec] [--out blender/cache]

Writes:
- cache/dust.pc2         3,200 points x 336 frames, Blender axes. GEO_dust_points reads it with a Mesh Cache
                         modifier, and GN_dust_instances instances a mesh per point. Drift and capture flight are
                         on ones; a landed particle rides the ball (section 11). Still from f252.
- cache/dust_attrs.json  per point: kind (0 clay grain, 1 fibre, 2 ink droplet), size (r), rotation (Euler XYZ,
                         radians), captured (bool), seeded from world.dust.attrSeed. Static over the shot.
"""
from __future__ import annotations

import argparse
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cache_io import write_json, write_pc2  # noqa: E402
from spec_io import load_spec, to_blender  # noqa: E402
from strip_math import StripRig  # noqa: E402
from timeline_math import seed_int  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))


def dust_attrs(rig: StripRig, dust: dict) -> dict:
    rng = np.random.default_rng(seed_int(dust["attrSeed"]))
    n = rig.dust_count
    kind = rig.dust_kind.astype(int)
    u = rng.random(n)
    size = np.empty(n)
    for k, key in ((0, "clayGrainSize"), (1, "fibreLength"), (2, "inkDropletSize")):
        lo, hi = dust[key]
        size[kind == k] = lo + (hi - lo) * u[kind == k]
    rot = rng.random((n, 3)) * 2 * np.pi
    return {"kind": kind.tolist(), "size": np.round(size, 6).tolist(), "rotation": np.round(rot, 6).tolist(),
            "captured": [i < rig.dust_captured for i in range(n)], "fibreRadius": dust["fibreRadius"]}


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=None)
    p.add_argument("--out", default=os.path.join(ROOT, "cache"))
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    args = p.parse_args(argv)
    t0 = time.time()
    spec = load_spec(args.spec)
    rig = StripRig(spec)
    n_frames = spec["timeline"]["durationInFrames"]
    os.makedirs(args.out, exist_ok=True)
    frames = np.stack([to_blender(rig.dust_positions(f)) for f in range(n_frames)]).astype(np.float32)
    write_pc2(os.path.join(args.out, "dust.pc2"), frames)
    attrs = dust_attrs(rig, spec["world"]["dust"])
    attrs["$comment"] = "Written by bake_dust.py. Per point, in the order of dust.pc2. Sizes in r."
    attrs["count"] = rig.dust_count
    attrs["landS"] = [round(float(v), 4) for v in rig.dust_land_s]
    attrs["landSNote"] = "For the first len(landS) points (the gathered ones): the strip coordinate s (r) each lands on. build_scene.py turns it into the strip's crust attribute."
    write_json(os.path.join(args.out, "dust_attrs.json"), attrs)
    print(f"dust.pc2: {n_frames} frames x {frames.shape[1]} points; {sum(attrs['captured'])} captured; {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
