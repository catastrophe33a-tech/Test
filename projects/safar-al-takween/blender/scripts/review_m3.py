"""M3 review: the look-dev sheet, and the bounce pulse in numbers (ART_DIRECTION.md sections 9, 18, 27).

    python3 blender/scripts/review_m3.py      (system Python with numpy + PIL; after render_lookdev.py)

Writes review/m3/
- contact_m3.jpg   the storyboard panel beside each look-dev still (VOID, world, air), at the 12 review frames.
- bounce_m3.json   the bounce pulse (section 9): per frame of B3, the mean albedo of the ball's outer surface that
                   faces both the lamp and the clay under it (front face: T_strip_paint.json's albedo along s). This
                   is what the clay receives as bounce, up to a constant; it is also the per-frame value the fallback
                   light (section 18) would be driven by. Reports its swing and how many dark/light alternations.
- bounce_m3.png    that curve.
"""
from __future__ import annotations

import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cache_io import write_json  # noqa: E402
from spec_io import load_spec  # noqa: E402
from strip_math import StripRig  # noqa: E402
from bounce_math import bounce  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "review", "m3")
PANELS = os.path.normpath(os.path.join(ROOT, "..", "exp01-kuwwirat", "storyboard", "panels"))
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
INK, DIM, BG = (225, 215, 195), (150, 140, 125), (14, 12, 10)


def plot(b, path):
    fr = sorted(int(f) for f in b["frames"])
    v = np.array([b["frames"][f]["bounce"] for f in fr])
    W, H, pad = 1100, 340, 60
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    fnt = ImageFont.truetype(FONT, 14)
    d.text((pad, 12), "Bounce onto the clay (lit, downward-facing albedo of the ball x its cover), f150-252", fill=INK, font=fnt)
    x = lambda f: pad + (f - fr[0]) / (fr[-1] - fr[0]) * (W - 2 * pad)  # noqa: E731
    y = lambda val: H - pad - val / (v.max() * 1.1) * (H - 2 * pad)  # noqa: E731
    for f, lab in ((168, "B3"), (228, "tuck"), (240, "B4")):
        d.line([(x(f), pad), (x(f), H - pad)], fill=(60, 55, 50))
        d.text((x(f) + 4, pad), lab, fill=DIM, font=ImageFont.truetype(FONT, 12))
    d.line([(x(f), y(val)) for f, val in zip(fr, v)], fill=(232, 165, 90), width=2)
    d.line([(pad, H - pad), (W - pad, H - pad)], fill=(90, 85, 80))
    for f in range(160, fr[-1] + 1, 20):
        d.text((x(f) - 10, H - pad + 6), f"f{f}", fill=DIM, font=ImageFont.truetype(FONT, 12))
    im.save(path)


def contact(rep):
    frames = sorted(int(f) for f in rep["frames"])
    names = {int(n.split("_f")[1][:3]): n for n in os.listdir(PANELS) if n.endswith(".jpg")}
    tw, th, padc, label = 480, 270, 12, 150
    sheet = Image.new("RGB", (label + 2 * tw + 4 * padc, len(frames) * (th + padc) + padc + 40), BG)
    d = ImageDraw.Draw(sheet)
    d.text((padc, 10), f"M3 look-dev (Cycles CPU, {rep['samples']} samples, {rep['resolution'][0]}x{rep['resolution'][1]}, "
                       "world + air). Left: storyboard panel. Right: render.", fill=INK, font=ImageFont.truetype(FONT, 18))
    for i, f in enumerate(frames):
        y = 40 + padc + i * (th + padc)
        info = rep["frames"][str(f)]
        d.text((padc, y), f"f{f}", fill=INK, font=ImageFont.truetype(FONT, 16))
        d.text((padc, y + 24), f"lamp {info['lamp_energy_w'] / 1000:.0f} kW\n{info['seconds']['total']:.0f} s",
               fill=DIM, font=ImageFont.truetype(FONT, 12))
        if f in names:
            sheet.paste(Image.open(os.path.join(PANELS, names[f])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + padc, y))
        sheet.paste(Image.open(os.path.join(OUT, info["file"])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + 2 * padc + tw, y))
    sheet.save(os.path.join(OUT, "contact_m3.jpg"), quality=88)


def main():
    spec = load_spec()
    rig = StripRig(spec)
    os.makedirs(OUT, exist_ok=True)
    paint = json.load(open(os.path.join(ROOT, "textures", "T_strip_paint.json"), encoding="utf-8"))
    b = bounce(spec, rig, paint)
    write_json(os.path.join(OUT, "bounce_m3.json"), b)
    plot(b, os.path.join(OUT, "bounce_m3.png"))
    print(json.dumps(b["B3"]), "paper", b["paperAlbedo"], "ink", b["inkAlbedo"])
    rep_path = os.path.join(OUT, "lookdev_report.json")
    if os.path.exists(rep_path):
        contact(json.load(open(rep_path, encoding="utf-8")))


if __name__ == "__main__":
    main()
