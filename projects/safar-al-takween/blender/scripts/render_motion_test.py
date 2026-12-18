"""Low-resolution grey-box motion test: render a frame range of a built scene as a PNG sequence (EEVEE).

    python blender/scripts/render_motion_test.py -- --blend blender/exp01.blend --out <dir> --frames 168-240

An animation render: run it only with the user's approval (ART_DIRECTION.md section 27). Writes <dir>/mt_####.png
at 25% (480x270) and 4 samples by default: enough to judge motion and cadence, not look.
"""
import argparse
import os
import sys
import time

import bpy


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--blend", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--frames", required=True, help="first-last, e.g. 168-240")
    p.add_argument("--scale", type=int, default=25)
    p.add_argument("--samples", type=int, default=4)
    args = p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = args.samples
    sc.eevee.use_shadows = True
    sc.render.resolution_percentage = args.scale
    sc.render.film_transparent = False
    sc.render.use_motion_blur = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    for vl in sc.view_layers:
        vl.use = vl.name == "VL_world"
    a, b = (int(v) for v in args.frames.split("-"))
    sc.frame_start, sc.frame_end = a, b
    sc.render.filepath = os.path.join(os.path.abspath(args.out), "mt_####")
    t = time.time()
    bpy.ops.render.render(animation=True)
    print(f"rendered {b - a + 1} frames in {time.time() - t:.1f} s", flush=True)


if __name__ == "__main__":
    main()
