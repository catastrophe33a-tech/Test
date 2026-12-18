"""M1 review sheet: the grey-box stills beside the storyboard panels, and the K6 sukun overlay.

    python3 blender/scripts/review_m1.py      (system Python with numpy + PIL; reads review/m1/greybox_*)

Writes into blender/review/m1/:
- contact_m1.jpg   12 rows: storyboard panel | grey-box still, frame, lens, L, lamp energy
- k6_overlay.jpg   the f312 and f333 stills, full size, with the typeset sukun ring as printed on the clay
                   (cyan) and the sphere's centre (magenta), both projected through the camera
- m1_gate.json     the numbers behind the gate (section 27)
"""
from __future__ import annotations

import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from camera_math import CameraRig  # noqa: E402
from spec_io import load_spec  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
M1 = os.path.join(ROOT, "review", "m1")
PANELS = os.path.normpath(os.path.join(ROOT, "..", "exp01-kuwwirat", "storyboard", "panels"))
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def project(sample, p, w, h):
    """Pinhole projection through a camera_math sample (horizontal sensor fit, 36 mm)."""
    R = sample.rotation  # columns: right, up, -forward (spec space)
    d = R.T @ (np.asarray(p, float) - sample.position)
    if d[2] >= 0:
        return None
    fx = sample.lens_mm / 36.0 * w
    return np.array([w / 2 + fx * d[0] / -d[2], h / 2 - fx * d[1] / -d[2]])


def main():
    spec = load_spec()
    world = spec["world"]
    rig = CameraRig(spec["camera"], spec["timeline"], world)
    rep = json.load(open(os.path.join(M1, "greybox_report.json"), encoding="utf-8"))
    frames = sorted(int(f) for f in rep["frames"])
    W, H = rep["resolution"]
    names = {int(n.split("_f")[1][:3]): n for n in os.listdir(PANELS) if n.endswith(".jpg")}

    # ---- contact sheet
    tw, th = 560, 315
    pad, label = 12, 230
    sheet = Image.new("RGB", (label + 2 * tw + 4 * pad, len(frames) * (th + pad) + pad + 40), (14, 12, 10))
    d = ImageDraw.Draw(sheet)
    d.text((pad, 10), "M1 grey-box (EEVEE, %d samples, %dx%d) beside the storyboard panels" % (rep["samples"], W, H), fill=(220, 210, 190), font=font(18))
    for i, f in enumerate(frames):
        y = 40 + pad + i * (th + pad)
        info = rep["frames"][str(f)]
        if f in names:
            sheet.paste(Image.open(os.path.join(PANELS, names[f])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + pad, y))
        sheet.paste(Image.open(os.path.join(M1, info["file"])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + 2 * pad + tw, y))
        lines = [names.get(f, "")[:3] + f"  f{f}", f"{info['lens_mm']} mm", f"L {info['L']} r   peel {info['peel']}",
                 f"core {'on' if info['core_visible'] else 'off'}  r {info['core_radius']}", f"ember {info['ember']}",
                 f"lamp {info['lamp_energy_w'] / 1000:.0f} kW"]
        for j, t in enumerate(lines):
            d.text((pad, y + 6 + j * 24), t, fill=(220, 210, 190) if j == 0 else (150, 140, 125), font=font(18 if j == 0 else 15))
    d.text((label + pad, 40 + pad - 2 - 16), "storyboard", fill=(150, 140, 125), font=font(13))
    d.text((label + 2 * pad + tw, 40 + pad - 2 - 16), "grey-box", fill=(150, 140, 125), font=font(13))
    sheet.save(os.path.join(M1, "contact_m1.jpg"), quality=90)

    # ---- K6 overlay and the gate numbers
    a = np.array(world["word"]["sukunAnchor"], float)
    S = np.array(world["sphere"]["centre"], float)
    ring_r = 1.024  # half the measured ring diameter (word_mask.json: 2.048 r)
    gate = {"frames": {}}
    tiles = []
    for f in (312, 333):
        s = rig.sample(f)
        img = Image.open(os.path.join(M1, rep["frames"][str(f)]["file"])).convert("RGB")
        dr = ImageDraw.Draw(img)
        ring = [project(s, a + ring_r * np.array([math.cos(t), 0, math.sin(t)]), W, H) for t in np.linspace(0, 2 * math.pi, 181)]
        dr.line([tuple(p) for p in ring], fill=(60, 220, 230), width=1)
        ca, cs = project(s, a, W, H), project(s, S, W, H)
        edge = project(s, S + np.array([1.0, 0, 0]), W, H)
        px_per_r = float(np.linalg.norm(edge - cs))
        for c, col in ((ca, (60, 220, 230)), (cs, (240, 60, 200))):
            dr.line([(c[0] - 6, c[1]), (c[0] + 6, c[1])], fill=col, width=1)
            dr.line([(c[0], c[1] - 6), (c[0], c[1] + 6)], fill=col, width=1)
        off_px = cs - ca
        gate["frames"][f] = {"sukun_on_clay_px": ca.round(2).tolist(), "sphere_centre_px": cs.round(2).tolist(),
                             "offset_px": off_px.round(2).tolist(), "offset_r": round(float(np.linalg.norm(off_px)) / px_per_r, 3),
                             "px_per_r": round(px_per_r, 2), "lens_mm": round(s.lens_mm, 2)}
        dr.text((10, 10), f"f{f}  cyan: sukun as printed on the clay   magenta: sphere centre   offset {gate['frames'][f]['offset_r']} r",
                fill=(230, 230, 230), font=font(15))
        tiles.append(img)
    ov = Image.new("RGB", (W, H * len(tiles)))
    for i, t in enumerate(tiles):
        ov.paste(t, (0, i * H))
    ov.save(os.path.join(M1, "k6_overlay.jpg"), quality=92)
    # Where the clay point under the sphere's apparent centre is, seen from K6 (the parallax of a point 1.15 r up).
    s = rig.sample(312)
    cam = s.position
    t = S[1] / (cam[1] - S[1])
    gate["sphere_centre_seen_on_clay_from_K6"] = (S + t * (S - cam)).round(4).tolist()
    with open(os.path.join(M1, "m1_gate.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(gate, fh, indent=1, sort_keys=True)
        fh.write("\n")
    print(json.dumps(gate, indent=1))


if __name__ == "__main__":
    main()
