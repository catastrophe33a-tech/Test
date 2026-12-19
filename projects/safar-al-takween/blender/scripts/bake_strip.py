"""Bake the strip (ART_DIRECTION.md section 20.9). numpy only: plain Python 3 or Blender's Python.

    python3 blender/scripts/bake_strip.py [--spec exp01-kuwwirat/spec] [--out blender/cache]

Writes, for frames 0-335, each frame evaluated on its own (frame N alone equals frame N in a sequence):
- cache/strip.pc2           (N+1) x 3 section vertices (left, centre, right; cupped), Blender axes. Read by
                            GEO_strip's Mesh Cache modifier; build_scene.py makes the matching topology.
- cache/strip_L.json        per frame: L (wound length), s_lift (the material at the clay contact), peel.
                            The 2D <-> 3D shader's drivers (section 19.3).
- cache/sphere_rotation.json per frame: the ball's rotation R(f) as a Blender-axes quaternion (w, x, y, z),
                            keyed on S_pivot. Twos while winding, ones in the settle (section 11).
- cache/ember_curve.json    the closing seam, sphere-local (Blender axes, about S): the upper edge of the last
                            wrap once the seam is level, on the edge itself (just outside it, in the paper's plane); plus ember(f).
- textures/T_trail.png/.json where the tail lay on the clay over the shot (union of its footprints), 8-bit,
                            soft-edged; the clay shader lightens and roughens it (section 19.1).
"""
from __future__ import annotations

import argparse
import math
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cache_io import write_json, write_pc2  # noqa: E402
from camera_math import quat_from_matrix  # noqa: E402
from heightmap_from_mask import gaussian, write_png_gray  # noqa: E402
from spec_io import SPEC_TO_BLENDER, load_spec, to_blender  # noqa: E402
from strip_math import StripRig  # noqa: E402
from timeline_math import Timeline  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
TRAIL_PX_PER_R = 32
TRAIL_SOFT = 0.05  # r, Gaussian sigma of the footprint's edge
EMBER_OUTSET = 0.004  # r beyond the paper's edge, in its plane: the tube (radius 0.006) sits on the edge itself (M3)


def bl_quat(R_spec: np.ndarray, prev=None) -> np.ndarray:
    q = quat_from_matrix(SPEC_TO_BLENDER @ R_spec @ SPEC_TO_BLENDER.T)
    q = q / np.linalg.norm(q)
    if prev is not None and np.dot(q, prev) < 0:
        q = -q  # keep sign continuity, so CONSTANT keys never flip
    return q


def bake_trail(rig: StripRig, frames, out_dir: str) -> dict:
    hw = rig.width / 2
    pts = []
    for f in frames:
        st = rig.state(f)
        on_clay = (~st.wound) & (st.lift <= 1e-9)
        pts.append(st.centre[on_clay][:, [0, 2]])
    pts = np.unique(np.round(np.concatenate(pts), 4), axis=0)
    pad = hw + 4 * TRAIL_SOFT
    x0, z0 = pts.min(axis=0) - pad
    x1, z1 = pts.max(axis=0) + pad
    k = TRAIL_PX_PER_R
    W, H = int(math.ceil((x1 - x0) * k)), int(math.ceil((z1 - z0) * k))
    img = np.zeros((H, W), np.float32)
    n = int(math.ceil(hw * k))
    yy, xx = np.mgrid[-n : n + 1, -n : n + 1]
    disk = np.argwhere(xx * xx + yy * yy <= (hw * k) ** 2) - n
    c = np.round((pts - [x0, z0]) * k).astype(int)
    c = np.unique(c, axis=0)
    for dy, dx in disk:
        r, q = c[:, 1] + dy, c[:, 0] + dx
        ok = (r >= 0) & (r < H) & (q >= 0) & (q < W)
        img[r[ok], q[ok]] = 1.0
    img = np.clip(gaussian(img, TRAIL_SOFT * k), 0, 1)
    write_png_gray(os.path.join(out_dir, "T_trail.png"), np.round(img * 255).astype(np.uint8))
    meta = {"$comment": "Written by blender/scripts/bake_strip.py. Where the tail lay on the clay over the shot; 1 = under the strip at some frame. Row 0 = zMin, column 0 = xMin.",
            "file": "T_trail.png", "widthPx": W, "heightPx": H, "pxPerR": k,
            "field": {"xMin": round(float(x0), 4), "xMax": round(float(x0 + W / k), 4), "zMin": round(float(z0), 4), "zMax": round(float(z0 + H / k), 4)}}
    write_json(os.path.join(out_dir, "T_trail.json"), meta)
    return meta


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=None)
    p.add_argument("--out", default=os.path.join(ROOT, "cache"))
    p.add_argument("--textures", default=os.path.join(ROOT, "textures"))
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    args = p.parse_args(argv)
    t0 = time.time()
    spec = load_spec(args.spec)
    rig = StripRig(spec)
    tl = Timeline(spec["timeline"])
    n_frames = spec["timeline"]["durationInFrames"]
    os.makedirs(args.out, exist_ok=True)

    frames = np.empty((n_frames, (rig.n_segments + 1) * 3, 3), np.float32)
    per_frame, rot = [], []
    prev_q = None
    for f in range(n_frames):
        st = rig.state(f)
        frames[f] = to_blender(rig.sections(st).reshape(-1, 3))
        q = bl_quat(st.R, prev_q)
        prev_q = q
        per_frame.append({"frame": f, "f2": st.f2, "L": round(float(st.L), 6), "s_lift": round(float(st.s_lift), 6), "peel": round(float(st.peel), 6),
                          "wound_fraction": round(float(st.wound.mean()), 6)})
        rot.append({"frame": f, "quat_wxyz": [round(float(v), 9) for v in q]})
    write_pc2(os.path.join(args.out, "strip.pc2"), frames)
    write_json(os.path.join(args.out, "strip_L.json"), {
        "$comment": "Written by bake_strip.py. L: wound length (r). s_lift: material coordinate at the clay contact; lift(s) = 1 - smoothstep(s_lift - liftOffLength, s_lift, s). On twos.",
        "S_total": round(rig.S_total, 6), "n_segments": rig.n_segments, "liftOffLength": rig.lift_length, "frames": per_frame})
    write_json(os.path.join(args.out, "sphere_rotation.json"), {
        "$comment": "Written by bake_strip.py. R(f) as a Blender-axes quaternion (w, x, y, z) about S; key it CONSTANT on S_pivot. Twos while winding, ones in the settle.",
        "pivot": [round(float(v), 6) for v in to_blender(rig.S)], "frames": rot})

    # The closing seam: the last wrap's upper edge (at rest), in the ball's own frame. After the tuck the
    # whole strip is wound and moves rigidly, so this curve rides S_pivot; check that it really is rigid.
    f_rest = rig.settle_end
    st = rig.state(f_rest)
    sec = rig.sections(st)
    wrap_len = rig.S_total - float(np.interp(2 * math.pi * (rig.wraps - 1), rig._theta, rig._cumW))
    last = st.s >= rig.S_total - wrap_len
    edges = {"left": sec[last, 0], "right": sec[last, 2]}
    side = max(edges, key=lambda k: edges[k][:, 1].mean())
    sign = -1.0 if side == "left" else 1.0  # left = centre - binormal
    edge_world = edges[side] + EMBER_OUTSET * sign * st.binormal[last]
    local_spec = (edge_world - rig.S) @ st.R  # R^T (p - S), row-wise
    worst = 0.0
    for f in range(spec["timeline"]["events"]["tuck"], n_frames, 3):
        sf = rig.state(f)
        e = rig.sections(sf)[last, 0 if side == "left" else 2] + EMBER_OUTSET * sign * sf.binormal[last]
        worst = max(worst, float(np.abs((e - rig.S) @ sf.R - local_spec).max()))
    if worst > 1e-6:
        raise SystemExit(f"the wound strip is not rigid after the tuck (seam moves {worst:.2e} r in the ball's frame)")
    step = max(1, last.sum() // 360)
    local_bl = to_blender(local_spec[::step])
    write_json(os.path.join(args.out, "ember_curve.json"), {
        "$comment": "Written by bake_strip.py. The closing seam (the last wrap's upper edge once level), sphere-local, Blender axes, about S. Parent to S_pivot. ember: emission factor per frame (0 before the tuck).",
        "edge": side, "outset_r": EMBER_OUTSET, "outsetAlongBinormal": sign, "points": [[round(float(v), 6) for v in pt] for pt in local_bl],
        "ember": [round(float(tl.ember(f)), 6) for f in range(n_frames)], "rigidCheckMaxR": worst})

    trail = bake_trail(rig, range(0, n_frames, 2), args.textures)
    print(f"strip.pc2: {n_frames} frames x {frames.shape[1]} vertices; seam edge {side}, {len(local_bl)} points; "
          f"trail {trail['widthPx']}x{trail['heightPx']} px; {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
