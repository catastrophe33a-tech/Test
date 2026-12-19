"""Paint the strip's faces (ART_DIRECTION.md sections 7 and 19.3). numpy only, seeded: same spec, same bytes.

    python3 blender/scripts/paint_strip.py [--spec exp01-kuwwirat/spec] [--out blender/textures]

The texture runs along the strip: column = material coordinate s (s = 0 is the tip, wound first), row = across
the strip (row 0 is UV v = 1, the right edge; the last row is v = 0, the left edge, where the seam runs).
- T_strip_front.png  RGBA 8-bit. RGB (sRGB): the front face. Stretches of iron-gall wash (INK_NIGHT where dense,
                     INK_BROWN where thin), 2.5-6 r long, brushed lengthwise, ragged and dry at their ends, with the
                     pressed ruling lines (mistara) pooling ink; bare PAPER_DAY between, unbleached and mottled.
                     A: the torn deckle edge (both faces use it).
- T_strip_relief.png 8-bit grey, 128 = flat: the ruling grooves and the paper's fibre, for the bump. The back face
                     reads it inverted (the grooves press through as ridges).
- T_strip_paint.json the layout (ink stretches), the resolution, and the front's mean linear albedo along s
                     (every 0.1 r), which review_m3.py uses for the bounce pulse (section 9).
"""
from __future__ import annotations

import argparse
import math
import os
import struct
import sys
import time
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cache_io import write_json  # noqa: E402
from heightmap_from_mask import _box, write_png_gray  # noqa: E402
from spec_io import hex_to_linear, load_spec  # noqa: E402
from strip_math import StripRig  # noqa: E402
from timeline_math import seed_int  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
PX_PER_R = 96
STRETCH = (2.5, 6.0)  # r, world.strip.frontFace
RAGGED = 0.15  # r, how far a transition wanders across the strip
DRY_END = 0.7  # r over which a stroke runs dry
RULING_R = (0.1, 0.2, 0.3, 0.4)  # r from the right edge: the mistara's cords
DECKLE = (0.004, 0.014)  # r, the torn edge eats this far in


def blur(a: np.ndarray, sigma_s: float, sigma_v: float) -> np.ndarray:
    """Separable near-Gaussian (three box passes): sigma_s along the strip (axis 1), sigma_v across (axis 0)."""
    out = a.astype(np.float32)
    for axis, sg in ((1, sigma_s), (0, sigma_v)):
        r = max(0, int(round((math.sqrt(12 * sg * sg / 3 + 1) - 1) / 2)))
        for _ in range(3):
            out = _box(out, r, axis)
    return out


def noise(rng, shape, sigma_s, sigma_v):
    n = blur(rng.standard_normal(shape).astype(np.float32), sigma_s, sigma_v)
    return n / max(1e-6, float(n.std()))


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def to_srgb8(lin: np.ndarray) -> np.ndarray:
    lin = np.clip(lin, 0, 1)
    s = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
    return np.round(s * 255).astype(np.uint8)


def write_png_rgba(path: str, rgba: np.ndarray) -> None:
    h, w, _ = rgba.shape
    rows = np.zeros((h, 1 + 4 * w), np.uint8)
    rows[:, 1:] = rgba.reshape(h, -1)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
                 + chunk(b"IDAT", zlib.compress(rows.tobytes(), 6)) + chunk(b"IEND", b""))


def paint(spec: dict, S_total: float):
    st = spec["world"]["strip"]
    pal = {k: np.array(hex_to_linear(spec["palette"][k]), np.float32) for k in ("PAPER_DAY", "INK_NIGHT", "INK_BROWN", "PAPER_SHADE")}
    if "inkAlbedo" in st:  # v002: the dense ink renders navy (world.strip.inkNote)
        pal["INK_NIGHT"] = np.array(hex_to_linear(st["inkAlbedo"]), np.float32)
    rng = np.random.default_rng(seed_int(st["paintSeed"]))
    W = int(round(S_total * PX_PER_R))
    H = int(round(st["width"] * PX_PER_R))
    s = (np.arange(W) + 0.5) / PX_PER_R  # r along
    d_right = (np.arange(H) + 0.5) / PX_PER_R  # r from the right edge (row 0)
    S, D = np.meshgrid(s, d_right)

    # Layout: alternating stretches; which comes first is seeded.
    bounds, x, ink_first = [0.0], 0.0, bool(rng.random() < 0.5)
    lead = st.get("tipPaperR")
    if lead is not None:  # v002: bare paper for `lead` r at the tip, then ink (world.strip.tipNote)
        bounds, x, ink_first = [0.0, lead], lead, False
    while x < S_total:
        x += rng.uniform(*STRETCH)
        bounds.append(min(x, S_total))
    stretches = [(bounds[i], bounds[i + 1]) for i in range(len(bounds) - 1) if (i % 2 == 0) == ink_first]

    cover = np.zeros((H, W), np.float32)
    dens = np.zeros((H, W), np.float32)
    streak = noise(rng, (H, W), 40.0, 0.8)  # lengthwise brush streaks
    grain = noise(rng, (H, W), 1.2, 1.2)
    for a, b in stretches:
        # Each end wanders across the strip, like a brush that started and lifted by hand.
        wa = RAGGED * noise(rng, (H, 1), 1.0, 4.0) * 0.5
        wb = RAGGED * noise(rng, (H, 1), 1.0, 4.0) * 0.5
        a_v, b_v = a + wa, b + wb
        inside = smoothstep(a_v - 0.03, a_v + 0.03, S) * (1 - smoothstep(b_v - 0.03, b_v + 0.03, S))
        forward = rng.random() < 0.5  # the stroke's direction: it runs dry at its far end
        to_end = (b_v - S) if forward else (S - a_v)
        dry = smoothstep(0.0, DRY_END, to_end)
        # Dry brush: near the end only the loaded streaks still mark the paper.
        broken = smoothstep(-0.4, 0.6, streak + 3.0 * dry - 1.6)
        base = rng.uniform(0.72, 0.95)
        d = base * (0.85 + 0.15 * streak) * (0.35 + 0.65 * dry)
        c = inside * broken
        cover = np.maximum(cover, c)
        dens = np.where(c > 0, np.maximum(dens, d * c), dens)
    dens = np.clip(dens + 0.04 * grain, 0, 1)

    # The mistara: cords pressed across the sheet before writing; ink pools in them.
    ruling = np.zeros((H, W), np.float32)
    for r0 in RULING_R:
        ruling = np.maximum(ruling, np.exp(-0.5 * ((D - r0) * PX_PER_R / 0.9) ** 2))
    ruling *= 0.75 + 0.25 * noise(rng, (1, W), 60.0, 1.0)  # pressed unevenly along its length
    dens = np.clip(dens + 0.18 * ruling * cover, 0, 1)

    mottle = 1 + 0.035 * noise(rng, (H, W), 30.0, 10.0) + 0.015 * grain
    paper = pal["PAPER_DAY"][None, None, :] * mottle[..., None]
    paper = paper * (1 - 0.05 * ruling[..., None])  # the groove's own shadow on bare paper
    t = smoothstep(0.15, 0.6, dens)[..., None]  # v002: was 0.3-0.85; less of each stretch reads brown
    ink = pal["INK_BROWN"][None, None, :] * (1 - t) + pal["INK_NIGHT"][None, None, :] * t
    k = np.clip(cover * np.minimum(1.0, dens * 1.4), 0, 1)[..., None]
    front = paper * (1 - k) + ink * k

    # Deckle: the edges are torn, not cut; a fibrous fringe, never a clean line.
    alpha = np.ones((H, W), np.float32)
    fringe = noise(rng, (H, W), 0.8, 0.8)
    for dist in (D, st["width"] - D):  # from the right edge, from the left edge
        e = DECKLE[0] + (DECKLE[1] - DECKLE[0]) * np.clip(0.5 + 0.35 * noise(rng, (1, W), 5.0, 1.0), 0, 1)
        alpha *= smoothstep(e - 0.004, e + 0.004, dist + 0.003 * fringe)

    relief = 0.5 - 0.12 * ruling + 0.06 * noise(rng, (H, W), 2.5, 0.7) + 0.03 * grain
    rgba = np.dstack([to_srgb8(front), np.round(alpha * 255).astype(np.uint8)])
    lum = front @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    centre = slice(int(0.1 * H), int(0.9 * H))
    step = int(round(0.1 * PX_PER_R))
    along = [round(float(lum[centre, i:i + step].mean()), 4) for i in range(0, W, step)]
    meta = {"pxPerR": PX_PER_R, "widthPx": W, "heightPx": H, "S_total": round(S_total, 6),
            "inkStretches": [[round(a, 4), round(b, 4)] for a, b in stretches],
            "rows": "row 0 = UV v 1 (the right edge), last row = v 0 (the left edge, the seam)",
            "albedoAlongS": {"stepR": step / PX_PER_R, "linearLuminance": along},
            "rulingR": list(RULING_R), "deckleR": list(DECKLE)}
    return rgba, np.round(np.clip(relief, 0, 1) * 255).astype(np.uint8), meta


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=None)
    p.add_argument("--out", default=os.path.join(ROOT, "textures"))
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    args = p.parse_args(argv)
    t0 = time.time()
    spec = load_spec(args.spec)
    rig = StripRig(spec)
    rgba, relief, meta = paint(spec, rig.S_total)
    os.makedirs(args.out, exist_ok=True)
    write_png_rgba(os.path.join(args.out, "T_strip_front.png"), rgba)
    write_png_gray(os.path.join(args.out, "T_strip_relief.png"), relief)
    meta["$comment"] = "Written by blender/scripts/paint_strip.py. Column = s (u = s / S_total), row 0 = v 1."
    write_json(os.path.join(args.out, "T_strip_paint.json"), meta)
    ink = sum(b - a for a, b in meta["inkStretches"])
    print(f"T_strip_front.png {meta['widthPx']}x{meta['heightPx']}: {len(meta['inkStretches'])} ink stretches, "
          f"{ink:.1f} of {meta['S_total']:.1f} r inked; {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
