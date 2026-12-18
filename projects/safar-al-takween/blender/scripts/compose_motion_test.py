"""Put motion-test sequences side by side, labelled, as an MP4 (and a filmstrip for review).

    python3 blender/scripts/compose_motion_test.py --out blender/review/m2/motion_test \\
        --variant "A|9 wraps, on twos (now)|<dir of mt_####.png>" --variant "B|..." ...

Each variant is "key|label|frames dir". The frames come from render_motion_test.py. System Python with PIL
and ffmpeg. Writes motion_test.mp4 (the variants side by side at 24 fps, played three times), one
motion_test_<key>.mp4 each, and motion_test_strip.jpg (consecutive frames of each variant, one row each).
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BG, INK, DIM = (14, 12, 10), (225, 215, 195), (150, 140, 125)
BEATS = [(0, "B0"), (48, "B1"), (108, "B2"), (168, "B3"), (228, "B4"), (270, "B5")]


def beat(f: int) -> str:
    return [b for s, b in BEATS if f >= s][-1]


def frames_of(d: str) -> dict[int, str]:
    out = {}
    for p in glob.glob(os.path.join(d, "mt_*.png")):
        m = re.search(r"mt_(\d+)\.png$", p)
        if m:
            out[int(m.group(1))] = p
    return out


def labelled(img: Image.Image, key: str, label: str, f: int, band: int) -> Image.Image:
    w, h = img.size
    out = Image.new("RGB", (w, h + band), BG)
    out.paste(img, (0, band))
    d = ImageDraw.Draw(out)
    d.text((8, 6), f"{key}  {label}", fill=INK, font=ImageFont.truetype(FONT, 15))
    d.text((8, 26), f"f{f}  {beat(f)}", fill=DIM, font=ImageFont.truetype(FONT, 12))
    return out


def encode(pattern: str, out: str, loops: int) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-stream_loop", str(loops - 1), "-framerate", "24", "-i", pattern,
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-r", "24", "-movflags", "+faststart", out], check=True)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--out", required=True)
    p.add_argument("--variant", action="append", required=True, help='"key|label|frames dir"')
    p.add_argument("--loops", type=int, default=3)
    p.add_argument("--strip", default="206-217", help="frames for the filmstrip, first-last")
    p.add_argument("--strip-crop", default="0.34,0.22,0.66,0.78", help="filmstrip crop, fractions x0,y0,x1,y1 (the ball)")
    args = p.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found")
    variants = [v.split("|", 2) for v in args.variant]
    seqs = [frames_of(d) for _, _, d in variants]
    common = sorted(set.intersection(*(set(s) for s in seqs)))
    if not common:
        sys.exit("no frame is in every variant")
    os.makedirs(args.out, exist_ok=True)
    band = 44
    with tempfile.TemporaryDirectory() as tmp:
        for i, f in enumerate(common):
            tiles = [labelled(Image.open(s[f]).convert("RGB"), k, lab, f, band) for (k, lab, _), s in zip(variants, seqs)]
            w, h = tiles[0].size
            row = Image.new("RGB", ((w + 4) * len(tiles) - 4, h), BG)
            for j, t in enumerate(tiles):
                row.paste(t, (j * (w + 4), 0))
                os.makedirs(os.path.join(tmp, variants[j][0]), exist_ok=True)
                t.save(os.path.join(tmp, variants[j][0], f"{i:04d}.png"))
            if row.size[0] % 2 or row.size[1] % 2:
                row = row.crop((0, 0, row.size[0] // 2 * 2, row.size[1] // 2 * 2))
            row.save(os.path.join(tmp, f"{i:04d}.png"))
        encode(os.path.join(tmp, "%04d.png"), os.path.join(args.out, "motion_test.mp4"), args.loops)
        for k, _, _ in variants:
            encode(os.path.join(tmp, k, "%04d.png"), os.path.join(args.out, f"motion_test_{k}.mp4"), args.loops)

    a, b = (int(x) for x in args.strip.split("-"))
    strip_frames = [f for f in common if a <= f <= b]
    x0, y0, x1, y1 = (float(v) for v in args.strip_crop.split(","))
    W0, H0 = Image.open(seqs[0][strip_frames[0]]).size
    box = (round(x0 * W0), round(y0 * H0), round(x1 * W0), round(y1 * H0))
    tw = 200
    th = round(tw * (box[3] - box[1]) / (box[2] - box[0]))
    sheet = Image.new("RGB", (60 + len(strip_frames) * (tw + 2), 30 + len(variants) * (th + 22)), BG)
    d = ImageDraw.Draw(sheet)
    d.text((8, 6), f"Consecutive frames f{strip_frames[0]}-f{strip_frames[-1]}, one row per variant (cropped to the ball)", fill=INK, font=ImageFont.truetype(FONT, 14))
    for r, ((k, lab, _), s) in enumerate(zip(variants, seqs)):
        y = 30 + r * (th + 22)
        d.text((8, y + 2), f"{k}  {lab}", fill=INK, font=ImageFont.truetype(FONT, 12))
        for c, f in enumerate(strip_frames):
            sheet.paste(Image.open(s[f]).convert("RGB").crop(box).resize((tw, th), Image.LANCZOS), (60 + c * (tw + 2), y + 18))
            if r == 0:
                d.text((60 + c * (tw + 2) + 4, y + 20), f"f{f}", fill=DIM, font=ImageFont.truetype(FONT, 11))
    sheet.save(os.path.join(args.out, "motion_test_strip.jpg"), quality=90)
    print(f"{len(common)} frames, {len(variants)} variants -> {args.out}")


if __name__ == "__main__":
    main()
