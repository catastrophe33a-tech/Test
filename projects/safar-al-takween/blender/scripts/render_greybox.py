"""Grey-box stills of the built scene (ART_DIRECTION.md section 27, M1 and M2): EEVEE, at the review frames only.
Never an animation.

    python blender/scripts/render_greybox.py [--blend blender/exp01.blend] [--frames 0,40,...] [--out blender/review/m2]
    (or: blender -b blender/exp01.blend -P blender/scripts/render_greybox.py -- ...)

Renders the scene as build_scene.py saved it, with the strip, ball and dust from the caches. Before each render it
checks the evaluated scene against the maths it was baked from:
- GEO_strip's evaluated vertices (Mesh Cache, before Solidify) against strip_math.sections() at that frame;
- GEO_ember in world space against the seam's edge from strip_math at that frame (from the tuck on);
- the dust instance count, and the first surface a ray from the camera through S meets (B2: the first rings
  must wind around nothing).
Writes <out>/<prefix>_f###.png and <prefix>_report.json. Nothing is saved back to the .blend.

M1's stills (review/m1/) came from an earlier version of this script that built the strip per frame and
showed a grey core sphere; M2 replaced both with the caches and the wound strip itself.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time

import bpy
import mathutils

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

from spec_io import load_spec, to_blender  # noqa: E402
from strip_math import StripRig  # noqa: E402

REVIEW_FRAMES = [0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333]


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    root = os.path.normpath(os.path.join(HERE, ".."))
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--blend", default=os.path.join(root, "exp01.blend"))
    p.add_argument("--spec", default=None, help="the spec the caches were baked from (default exp01-kuwwirat/spec)")
    p.add_argument("--out", default=os.path.join(root, "review", "m2"))
    p.add_argument("--frames", default=",".join(map(str, REVIEW_FRAMES)))
    p.add_argument("--scale", type=int, default=50, help="resolution percentage (50 = 960x540)")
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--engine", default="EEVEE", choices=["EEVEE", "CYCLES"])
    p.add_argument("--prefix", default="greybox")
    p.add_argument("--check-only", action="store_true", help="run the checks, render nothing")
    return p.parse_args(argv)


def project(sc, cam, p_bl):
    v = world_to_camera_view(sc, cam, mathutils.Vector(p_bl))
    k = sc.render.resolution_percentage / 100
    return [round(v.x * sc.render.resolution_x * k, 2), round((1 - v.y) * sc.render.resolution_y * k, 2), round(v.z, 3)]


def evaluated_vertices(obj, depsgraph, skip_after=None):
    """World-space vertices of obj after its modifiers up to (not including) skip_after."""
    hidden = []
    if skip_after:
        for m in obj.modifiers:
            if m.name == skip_after or hidden:
                hidden.append((m, m.show_viewport))
                m.show_viewport = False
        depsgraph.update()
    me = obj.evaluated_get(depsgraph).to_mesh()
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    obj.evaluated_get(depsgraph).to_mesh_clear()
    for m, v in hidden:
        m.show_viewport = v
    if hidden:
        depsgraph.update()
    M = np.array(obj.matrix_world)
    co = co.reshape(-1, 3)
    return co @ M[:3, :3].T + M[:3, 3]


def main():
    args = parse_args()
    if bpy.data.filepath != os.path.abspath(args.blend):
        bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    spec = load_spec(args.spec)
    rig = StripRig(spec)
    sc = bpy.context.scene
    cam = sc.camera
    frames = [int(f) for f in args.frames.split(",") if f.strip()]

    sc.render.engine = "BLENDER_EEVEE" if args.engine == "EEVEE" else "CYCLES"
    if args.engine == "EEVEE":
        sc.eevee.taa_render_samples = args.samples
        sc.eevee.use_shadows = True
    else:
        sc.cycles.device = "CPU"
        sc.cycles.samples = args.samples
    sc.render.resolution_percentage = args.scale
    sc.render.film_transparent = False
    sc.render.use_motion_blur = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    for vl in sc.view_layers:
        vl.use = vl.name == "VL_world"

    strip = bpy.data.objects["GEO_strip"]
    ember = bpy.data.objects["GEO_ember"]
    dust = bpy.data.objects["GEO_dust_points"]
    with open(os.path.join(os.path.dirname(bpy.data.filepath), "cache", "ember_curve.json"), encoding="utf-8") as fh:
        ember_meta = json.load(fh)
    edge_col = 0 if ember_meta["edge"] == "left" else 2
    os.makedirs(args.out, exist_ok=True)
    report = {"engine": sc.render.engine, "samples": args.samples,
              "resolution": [sc.render.resolution_x * args.scale // 100, sc.render.resolution_y * args.scale // 100], "frames": {}}
    S_bl = to_blender(rig.S)
    for f in frames:
        t0 = time.time()
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        st = rig.state(f)
        want = to_blender(rig.sections(st).reshape(-1, 3))
        got = evaluated_vertices(strip, dg, skip_after="SOL_paper")
        strip_err = float(np.abs(got - want).max()) if got.shape == want.shape else float("inf")
        ember_err = None
        if not ember.hide_render:
            M = np.array(ember.matrix_world)
            pts = np.array([p.co[:3] for p in ember.data.splines[0].points])
            world = pts @ M[:3, :3].T + M[:3, 3]
            wrap_len = rig.S_total - float(np.interp(2 * math.pi * (rig.wraps - 1), rig._theta, rig._cumW))
            last = st.s >= rig.S_total - wrap_len
            ref = to_blender(rig.sections(st)[last, edge_col] + ember_meta["outset_r"] * ember_meta["outsetAlongBinormal"] * st.binormal[last])
            d = np.linalg.norm(world[:, None, :] - ref[None, :, :], axis=2).min(axis=1)
            ember_err = round(float(d.max()), 5)
        inst = sum(1 for i in dg.object_instances if i.is_instance and i.parent and i.parent.original.name == dust.name)
        origin = mathutils.Vector(cam.matrix_world.translation)
        direction = (mathutils.Vector(S_bl.tolist()) - origin).normalized()
        hit, loc, _, _, hobj, _ = sc.ray_cast(dg, origin, direction)
        dist_S = (mathutils.Vector(S_bl.tolist()) - origin).length
        first = {"object": hobj.name if hit else None, "before_S_r": round(dist_S - (loc - origin).length, 3) if hit else None}
        info = {"L": round(st.L, 3), "peel": round(st.peel, 3), "wound_fraction": round(float(st.wound.mean()), 4),
                "strip_cache_max_error_r": strip_err, "ember_max_error_r": ember_err, "dust_instances": inst,
                "ray_through_S_first_hit": first, "lamp_energy_w": round(bpy.data.objects["L_lamp"].data.energy, 2),
                "lens_mm": round(cam.data.lens, 2), "S_px": project(sc, cam, S_bl.tolist())}
        if not args.check_only:
            path = os.path.join(args.out, f"{args.prefix}_f{f:03d}.png")
            sc.render.filepath = path
            bpy.ops.render.render(write_still=True)
            info["file"] = os.path.basename(path)
        info["seconds"] = round(time.time() - t0, 1)
        report["frames"][str(f)] = info
        print(f"f{f:03d}  strip err {strip_err:.2e}  ember err {ember_err}  dust {inst}  ray {first}  {info['seconds']} s", flush=True)
    with open(os.path.join(args.out, f"{args.prefix}_report.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(report, fh, indent=1, sort_keys=True)
        fh.write("\n")


if __name__ == "__main__":
    main()
