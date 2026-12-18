"""M1 grey-box stills (ART_DIRECTION.md section 27): EEVEE, at the review frames only. Never an animation.

    python blender/scripts/render_greybox.py [--blend blender/exp01.blend] [--frames 0,40,...] [--scale 50]
    (or: blender -b blender/exp01.blend -P blender/scripts/render_greybox.py -- ...)

Opens the scene build_scene.py saved and, per frame, adds what M2 will bake as caches:
- GEO_strip: the strip from strip_math.sections(), a three-vertex section per station, flat grey paper;
- GEO_sphere_proxy (built by build_scene.py): the wound ball's core, at the current layer radius, shown
  from the third wrap on (B2: "the centre must stay empty until the third wrap");
- GEO_ember: the closing seam (the last wrap) as a thin emissive tube, from the tuck on, at ember(f).
The clay, the camera and the lamp are the built scene's, untouched. Writes blender/review/m1/greybox_fNNN.png
and greybox_report.json (where S and the sukun land in each frame, and the lamp energy). Nothing is saved
back to the .blend.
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

from spec_io import hex_to_linear, load_spec, to_blender  # noqa: E402
from strip_math import StripRig  # noqa: E402
from timeline_math import Timeline  # noqa: E402

REVIEW_FRAMES = [0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333]
EMBER_TUBE_RADIUS = 0.012
EMBER_GAIN = 40.0  # grey-box emission strength at ember = 1 (M3 sets the real one, in LG_ember)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    root = os.path.normpath(os.path.join(HERE, ".."))
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--blend", default=os.path.join(root, "exp01.blend"))
    p.add_argument("--out", default=os.path.join(root, "review", "m1"))
    p.add_argument("--frames", default=",".join(map(str, REVIEW_FRAMES)))
    p.add_argument("--scale", type=int, default=50, help="resolution percentage (50 = 960x540)")
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--engine", default="EEVEE", choices=["EEVEE", "CYCLES"])
    p.add_argument("--prefix", default="greybox")
    return p.parse_args(argv)


def mat(name, rgb, rough=0.8, emission=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*rgb, 1.0)
    b.inputs["Roughness"].default_value = rough
    if emission is not None:
        b.inputs["Emission Color"].default_value = (*emission, 1.0)
        b.inputs["Emission Strength"].default_value = 0.0
    return m


def strip_mesh(rig, st, name, material):
    sec = rig.sections(st)  # (N+1, 3, 3), spec space
    n = sec.shape[0]
    verts = to_blender(sec.reshape(-1, 3))
    faces = []
    for i in range(n - 1):
        a = 3 * i
        faces.append((a, a + 1, a + 4, a + 3))
        faces.append((a + 1, a + 2, a + 5, a + 4))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], faces)
    me.update()
    me.shade_smooth()
    me.materials.append(material)
    return me


def ember_curve(points_spec, name, material):
    cu = bpy.data.curves.new(name, type="CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = EMBER_TUBE_RADIUS
    cu.bevel_resolution = 2
    sp = cu.splines.new("POLY")
    pts = to_blender(points_spec)
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q.tolist(), 1.0)
    sp.use_cyclic_u = False
    cu.materials.append(material)
    return cu


def project(sc, cam, p_spec):
    v = world_to_camera_view(sc, cam, mathutils.Vector(to_blender(np.asarray(p_spec, float)).tolist()))
    return [round(v.x * sc.render.resolution_x * sc.render.resolution_percentage / 100, 2),
            round((1 - v.y) * sc.render.resolution_y * sc.render.resolution_percentage / 100, 2), round(v.z, 3)]


def main():
    args = parse_args()
    if bpy.data.filepath != os.path.abspath(args.blend):
        bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    spec = load_spec()
    pal, world = spec["palette"], spec["world"]
    tl = Timeline(spec["timeline"])
    rig = StripRig(spec)
    sc = bpy.context.scene
    cam = sc.camera
    frames = [int(f) for f in args.frames.split(",") if f.strip()]

    # Grey-box render settings (never the final ones: build_scene.py keeps those for Cycles).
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

    paper = mat("M_grey_paper", hex_to_linear(pal["PAPER_DAY"]), 0.85)
    ember_m = mat("M_grey_ember", [0.0, 0.0, 0.0], 0.5, emission=hex_to_linear(pal["EMBER"]) if "EMBER" in pal else hex_to_linear(pal["LAMP"]))
    proxy = bpy.data.objects["GEO_sphere_proxy"]
    strip_obj = bpy.data.objects.new("GEO_strip", None)
    ember_obj = None
    three_wraps = float(np.interp(2 * math.pi * 3, rig._theta, rig._cumW))
    os.makedirs(args.out, exist_ok=True)
    report = {"engine": sc.render.engine, "samples": args.samples,
              "resolution": [sc.render.resolution_x * args.scale // 100, sc.render.resolution_y * args.scale // 100],
              "frames": {}}
    for f in frames:
        t0 = time.time()
        sc.frame_set(f)
        st = rig.state(f)
        # strip
        old = bpy.data.objects.get("GEO_strip")
        if old is not None:
            me_old = old.data
            bpy.data.objects.remove(old)
            if me_old is not None:
                bpy.data.meshes.remove(me_old)
        me = strip_mesh(rig, st, f"GEO_strip_f{f:03d}", paper)
        strip_obj = bpy.data.objects.new("GEO_strip", me)
        bpy.data.collections["STRIP"].objects.link(strip_obj)
        # core sphere
        core_on = st.L >= three_wraps
        r_core = rig.rho_at(st.L) - 0.015
        proxy.scale = (r_core, r_core, r_core)
        proxy.hide_render = not core_on
        # ember seam
        if ember_obj is not None:
            cu_old = ember_obj.data
            bpy.data.objects.remove(ember_obj)
            bpy.data.curves.remove(cu_old)
            ember_obj = None
        e = tl.ember(f)
        if e > 1e-4 and st.wound.all():
            seam = rig.S + (rig.seam_local(360) * 1.004) @ st.R.T
            ember_obj = bpy.data.objects.new("GEO_ember", ember_curve(seam, f"GEO_ember_f{f:03d}", ember_m))
            bpy.data.collections["SPHERE_FX"].objects.link(ember_obj)
            b = next(n for n in ember_m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            b.inputs["Emission Strength"].default_value = EMBER_GAIN * e
        path = os.path.join(args.out, f"{args.prefix}_f{f:03d}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        report["frames"][str(f)] = {
            "file": os.path.basename(path), "seconds": round(time.time() - t0, 1),
            "L": round(st.L, 3), "peel": round(st.peel, 3), "core_visible": bool(core_on), "core_radius": round(r_core, 3),
            "ember": round(e, 4), "lamp_energy_w": round(bpy.data.objects["L_lamp"].data.energy, 2),
            "lens_mm": round(cam.data.lens, 2),
            "S_px": project(sc, cam, rig.S), "sukun_anchor_px": project(sc, cam, world["word"]["sukunAnchor"]),
        }
        print(f"f{f:03d}  {report['frames'][str(f)]['seconds']} s  -> {path}", flush=True)
    with open(os.path.join(args.out, f"{args.prefix}_report.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(report, fh, indent=1, sort_keys=True)
        fh.write("\n")


if __name__ == "__main__":
    main()
