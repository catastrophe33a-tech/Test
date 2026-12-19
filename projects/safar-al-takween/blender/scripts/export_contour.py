"""The drawn contour per frame (passes.json data 'contour', ART_DIRECTION.md section 26.4). numpy only.

    python3 blender/scripts/export_contour.py [--version v001] [--frames 0-335]

The strip's two edges (strip_math sections, cup and sag included) projected through CAM_main (camera_math), at
1920x1080, sampled every 0.1 r of strip length on the flat and lift-off parts only, with
alpha = 1 - smoothstep(0, 0.8, lift): the line fades out ahead of the light.

passes.json asks Remotion to mask the line with a rendered matte; this prototype renders no matte. Instead each
point is tested against the ball (a sphere at S, of the outermost wound radius): a point behind it from the camera
gets alpha 0. Points behind the camera or more than 40 px outside the frame end a run; each run is one entry.

Writes remotion/public/exp01/blender/<version>/contour/contour_####.json:
    {"frame": f, "edges": [{"side": "near"|"far", "points": [[x_px, y_px, alpha], ...]}, ...]}
'near' is the edge nearer the camera at the middle of the run.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from camera_math import CameraRig, horizontal_fov_deg  # noqa: E402
from spec_io import load_spec  # noqa: E402
from strip_math import StripRig, smoothstep  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
STEP_R = 0.1
MARGIN = 40.0


def project(cam, pts, w, h):
    rel = (pts - cam.position) @ cam.rotation  # camera space: x right, y up, -z forward
    z = -rel[:, 2]
    fpx = (w / 2) / math.tan(math.radians(horizontal_fov_deg(cam.lens_mm)) / 2)
    x = w / 2 + fpx * rel[:, 0] / np.maximum(z, 1e-6)
    y = h / 2 - fpx * rel[:, 1] / np.maximum(z, 1e-6)
    return np.column_stack([x, y]), z


def behind_ball(cam_pos, pts, S, radius):
    """True where the segment camera -> point passes through the sphere before reaching the point."""
    d = pts - cam_pos
    dist = np.linalg.norm(d, axis=1)
    u = d / dist[:, None]
    oc = cam_pos - S
    b = u @ oc
    disc = b * b - (oc @ oc - radius * radius)
    t_hit = -b - np.sqrt(np.maximum(disc, 0.0))
    return (disc > 0) & (t_hit > 0) & (t_hit < dist - 0.02)


def frame_contour(rig: StripRig, cams: CameraRig, f: int, w: int, h: int) -> dict:
    st = rig.state(f)
    cam = cams.sample(f)
    sec = rig.sections(st)
    ds = float(np.median(np.diff(st.s)))
    idx = np.arange(0, len(st.s), max(1, int(round(STEP_R / ds))))
    alpha = 1.0 - smoothstep(0.0, 0.8, st.lift[idx])
    keep = alpha > 1e-3
    radius = float(np.linalg.norm(st.centre[st.wound] - rig.S, axis=1).max()) + rig.width * 0.05 if st.wound.any() else 0.0
    edges = []
    for k, name in ((0, "left"), (2, "right")):
        P = sec[idx, k]
        xy, z = project(cam, P, w, h)
        a = alpha.copy()
        if radius > 0:
            a[behind_ball(cam.position, P, rig.S, radius)] = 0.0
        ok = keep & (z > 0.05) & (xy[:, 0] > -MARGIN) & (xy[:, 0] < w + MARGIN) & (xy[:, 1] > -MARGIN) & (xy[:, 1] < h + MARGIN)
        # contiguous runs of ok points
        run = []
        for i in range(len(idx)):
            if ok[i]:
                run.append(i)
            if (not ok[i] or i == len(idx) - 1) and len(run) >= 2:
                edges.append((name, run, float(np.median(z[run])), xy, a))
            if not ok[i]:
                run = []
    out = []
    # 'near' / 'far': of the two edges, which is nearer the camera (by median depth over the frame)
    zl = [e[2] for e in edges if e[0] == "left"]
    zr = [e[2] for e in edges if e[0] == "right"]
    left_near = (np.median(zl) if zl else 0) <= (np.median(zr) if zr else 0)
    for name, run, _, xy, a in edges:
        side = "near" if (name == "left") == left_near else "far"
        pts = [[round(float(xy[i, 0]), 1), round(float(xy[i, 1]), 1), round(float(a[i]), 3)] for i in run]
        out.append({"side": side, "points": pts})
    return {"frame": f, "edges": out}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=None)
    p.add_argument("--version", default="v001")
    p.add_argument("--frames", default="0-335")
    p.add_argument("--out", default=None)
    args = p.parse_args(argv)
    spec = load_spec(args.spec)
    out = args.out or os.path.normpath(os.path.join(ROOT, "..", "remotion", "public", "exp01", "blender", args.version, "contour"))
    os.makedirs(out, exist_ok=True)
    rig = StripRig(spec)
    cams = CameraRig(spec["camera"], spec["timeline"], spec["world"])
    w, h = spec["timeline"]["width"], spec["timeline"]["height"]
    a, b = (int(x) for x in args.frames.split("-"))
    n_pts = 0
    for f in range(a, b + 1):
        c = frame_contour(rig, cams, f, w, h)
        n_pts += sum(len(e["points"]) for e in c["edges"])
        with open(os.path.join(out, f"contour_{f:04d}.json"), "w", encoding="utf-8", newline="\n") as fh:
            json.dump(c, fh, separators=(",", ":"))
            fh.write("\n")
    print(f"contour: frames {a}-{b} -> {out} ({n_pts} points)")


if __name__ == "__main__":
    main()
