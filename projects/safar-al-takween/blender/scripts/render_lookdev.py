"""M3 look-dev stills (ART_DIRECTION.md sections 25.2, 27): Cycles, at the review frames only.

    python blender/scripts/render_lookdev.py -- [--frames 0,40,...] [--scale 50] [--samples 128]

Opens blender/exp01.blend (built without --grey) and, per frame, renders the two view layers apart, as M4 will
receive them: VL_world (everything but the air, film transparent) and VL_volume (the air, solids as holdout).
Writes review/m3/world_f###.png and volume_f###.png (RGBA, AgX applied), and lookdev_f###.png: VOID, then the
world over it, then the air over that: straight-alpha 'over' in display space, as Remotion will composite.
Also: --lamp-off renders with the lamp at 0 (for the ember's base, section 19.5), and --no-strip-bounce with the strip
casting no diffuse bounce (against a normal render, that measures the bounce pulse, section 9); use --prefix with both.
Stills only. Never -a.
"""
import argparse
import json
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spec_io import load_spec  # noqa: E402

REVIEW_FRAMES = [0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333]


def parse_args():
    root = os.path.normpath(os.path.join(HERE, ".."))
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--blend", default=os.path.join(root, "exp01.blend"))
    p.add_argument("--out", default=os.path.join(root, "review", "m3"))
    p.add_argument("--frames", default=",".join(map(str, REVIEW_FRAMES)))
    p.add_argument("--scale", type=int, default=50, help="resolution percentage (50 = 960x540)")
    p.add_argument("--samples", type=int, default=128, help="look-dev: 128 (section 25.2)")
    p.add_argument("--threads", type=int, default=0)
    p.add_argument("--no-volume", action="store_true")
    p.add_argument("--lamp-off", action="store_true", help="lamp energy 0 (the ember's base, section 19.5)")
    p.add_argument("--prefix", default="")
    p.add_argument("--no-strip-bounce", action="store_true",
                   help="the strip casts no diffuse bounce (visible_diffuse off): with a normal render, measures the bounce pulse")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])


def read_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"  # the file is display-referred already: read its bytes as they are
    img.alpha_mode = "STRAIGHT"
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[::-1]  # top row first


def write_rgb(path, rgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new("lookdev_out", w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"  # already display-referred
    px = np.dstack([rgb[::-1], np.ones((h, w, 1), np.float32)]).ravel()
    img.pixels.foreach_set(px.astype(np.float32))
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def over(top, base_rgb):
    a = top[..., 3:4]
    return top[..., :3] * a + base_rgb * (1 - a)


def main():
    args = parse_args()
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    sc = bpy.context.scene
    if sc.get("exp01_milestone") != "M3 look-dev":
        raise SystemExit(f"{args.blend} was built as {sc.get('exp01_milestone')!r}; rebuild without --grey")
    spec = load_spec()
    void = np.array([int(spec["palette"]["VOID"][i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = args.samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    if args.threads:
        sc.render.threads_mode, sc.render.threads = "FIXED", args.threads
    sc.render.resolution_percentage = args.scale
    sc.render.film_transparent = True
    sc.render.use_motion_blur = False  # a still: the review is of the look, not the blur
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    lamp = bpy.data.objects["L_lamp"]
    if args.lamp_off and lamp.data.animation_data:
        lamp.data.animation_data_clear()
    if args.no_strip_bounce:
        bpy.data.objects["GEO_strip"].visible_diffuse = False
    os.makedirs(args.out, exist_ok=True)
    layers = [("world", "VL_world")] + ([] if args.no_volume else [("volume", "VL_volume")])
    report_path = os.path.join(args.out, f"{args.prefix}lookdev_report.json")
    report = json.load(open(report_path)) if os.path.exists(report_path) else {}
    report.update({"engine": "CYCLES (CPU)", "samples": args.samples, "denoiser": sc.cycles.denoiser,
                   "resolution": [sc.render.resolution_x * args.scale // 100, sc.render.resolution_y * args.scale // 100],
                   "lampOff": args.lamp_off, "noStripBounce": args.no_strip_bounce})
    report.setdefault("frames", {})
    for f in [int(x) for x in args.frames.split(",") if x.strip()]:
        t0 = time.time()
        sc.frame_set(f)
        if args.lamp_off:
            lamp.data.energy = 0.0
        info = {"lamp_energy_w": round(lamp.data.energy, 1), "seconds": {}}
        rgb = np.broadcast_to(void, (sc.render.resolution_y * args.scale // 100, sc.render.resolution_x * args.scale // 100, 3)).copy()
        for tag, vl_name in layers:
            t1 = time.time()
            for vl in sc.view_layers:
                vl.use = vl.name == vl_name
            path = os.path.join(args.out, f"{args.prefix}{tag}_f{f:03d}.png")
            sc.render.filepath = path
            bpy.ops.render.render(write_still=True, layer=vl_name)
            rgb = over(read_rgba(path), rgb)
            info["seconds"][tag] = round(time.time() - t1, 1)
        out = os.path.join(args.out, f"{args.prefix}lookdev_f{f:03d}.png")
        write_rgb(out, np.clip(rgb, 0, 1))
        info["file"] = os.path.basename(out)
        info["seconds"]["total"] = round(time.time() - t0, 1)
        report["frames"][str(f)] = info
        print(f"f{f:03d}  {info['seconds']}", flush=True)
        with open(report_path, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(report, fh, indent=1, sort_keys=True)
            fh.write("\n")


if __name__ == "__main__":
    main()
