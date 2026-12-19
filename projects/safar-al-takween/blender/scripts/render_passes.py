"""The film's Blender passes (passes.json), every frame, for Remotion. Only after the user approves a full render.

    python blender/scripts/render_passes.py -- [--frames 0-335] [--version v001] [--scale 50] [--samples 32]

Opens blender/exp01.blend (built without --grey) and, per frame, renders three passes into
remotion/public/exp01/blender/<version>/:
- world/world_####.png    VL_world without the ember (SPHERE_FX excluded): RGBA, straight alpha, AgX baked.
- volume/volume_####.png  VL_volume (the air, solids as holdout), RGB on black (premultiplied), for 'screen'.
                          Rendered at half the world's resolution: it is soft haze; Remotion scales it.
- ember/ember_####.png    the ember alone: VL_world with the lights excluded (the air is never in it), so only the seam's own
                          emission and its light on the paper remain; RGB on black, for 'plus-lighter'. Black
                          (and not rendered) before the ember comes in (timeline.events.emberIn).
Resumable: a frame whose three files exist is skipped (--force renders it again). Writes render_report.json.

Deviations from passes.json, decided for this prototype on a 4-core CPU: 50% resolution (Remotion scales to
1920x1080), 32 samples with OpenImageDenoise, no matte and no mist pass (export_contour.py occludes the drawn
line against the ball analytically). Motion blur stays on (the camera alone blurs).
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

ROOT = os.path.normpath(os.path.join(HERE, ".."))


def parse_args():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--blend", default=os.path.join(ROOT, "exp01.blend"))
    p.add_argument("--version", default="v001")
    p.add_argument("--out", default=None, help="default: remotion/public/exp01/blender/<version>")
    p.add_argument("--frames", default="0-335", help="a-b or a,b,c")
    p.add_argument("--scale", type=int, default=50)
    p.add_argument("--volume-scale", type=int, default=25)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--volume-samples", type=int, default=16)
    p.add_argument("--ember-samples", type=int, default=16)
    p.add_argument("--force", action="store_true")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
    a.out = a.out or os.path.normpath(os.path.join(ROOT, "..", "remotion", "public", "exp01", "blender", a.version))
    return a


def frames_of(text):
    if "-" in text and "," not in text:
        a, b = text.split("-")
        return list(range(int(a), int(b) + 1))
    return [int(x) for x in text.split(",") if x.strip()]


def read_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "STRAIGHT"
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)


def write_rgb(path, rgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new("pass_out", w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.dstack([rgb, np.ones((h, w, 1), np.float32)]).ravel().astype(np.float32))
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def premultiplied(path):
    """RGBA straight -> RGB on black, in place."""
    px = read_rgba(path)
    write_rgb(path, np.clip(px[..., :3] * px[..., 3:4], 0, 1))


def main():
    args = parse_args()
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    sc = bpy.context.scene
    if sc.get("exp01_milestone") != "M3 look-dev":
        raise SystemExit(f"{args.blend} was built as {sc.get('exp01_milestone')!r}; rebuild without --grey")
    spec = load_spec()
    ember_in = spec["timeline"]["events"]["emberIn"][0]
    c = sc.cycles
    c.device = "CPU"
    c.use_adaptive_sampling = True
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    vl_world, vl_vol = sc.view_layers["VL_world"], sc.view_layers["VL_volume"]
    lc = vl_world.layer_collection.children
    for sub in ("world", "volume", "ember"):
        os.makedirs(os.path.join(args.out, sub), exist_ok=True)
    report_path = os.path.join(args.out, "render_report.json")
    report = json.load(open(report_path, encoding="utf-8")) if os.path.exists(report_path) else {"frames": {}}
    report.update({"engine": "CYCLES (CPU)", "denoiser": "OPENIMAGEDENOISE", "scale": args.scale,
                   "volumeScale": args.volume_scale, "samples": {"world": args.samples, "volume": args.volume_samples,
                   "ember": args.ember_samples}, "motionBlur": [sc.render.use_motion_blur, sc.render.motion_blur_shutter],
                   "blenderMilestone": sc["exp01_milestone"]})

    def render(vl, path, scale, samples, excluded=()):
        for v in sc.view_layers:
            v.use = v == vl
        for name in ("SPHERE_FX", "LIGHT"):
            lc[name].exclude = name in excluded  # VL_world excludes AIR always: the air is VL_volume's
        sc.render.resolution_percentage = scale
        c.samples = samples
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True, layer=vl.name)

    t_all = time.time()
    for f in frames_of(args.frames):
        paths = {k: os.path.join(args.out, k, f"{k}_{f:04d}.png") for k in ("world", "volume", "ember")}
        if not args.force and all(os.path.exists(p) for p in paths.values()):
            continue
        t0 = time.time()
        sc.frame_set(f)
        secs = {}
        t1 = time.time()
        render(vl_world, paths["world"], args.scale, args.samples, excluded=("SPHERE_FX",))
        secs["world"] = round(time.time() - t1, 1)
        t1 = time.time()
        render(vl_vol, paths["volume"], args.volume_scale, args.volume_samples)
        premultiplied(paths["volume"])
        secs["volume"] = round(time.time() - t1, 1)
        t1 = time.time()
        if f >= ember_in:
            render(vl_world, paths["ember"], args.scale, args.ember_samples, excluded=("LIGHT",))
            premultiplied(paths["ember"])
        else:
            h, w = sc.render.resolution_y * args.scale // 100, sc.render.resolution_x * args.scale // 100
            write_rgb(paths["ember"], np.zeros((h, w, 3), np.float32))
        secs["ember"] = round(time.time() - t1, 1)
        secs["total"] = round(time.time() - t0, 1)
        report["frames"][f"{f:04d}"] = secs
        print(f"f{f:04d} {secs}", flush=True)
        with open(report_path, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(report, fh, indent=1, sort_keys=True)
            fh.write("\n")
    for name in ("SPHERE_FX", "LIGHT"):
        lc[name].exclude = False
    print(f"done in {time.time() - t_all:.0f} s")


if __name__ == "__main__":
    main()
