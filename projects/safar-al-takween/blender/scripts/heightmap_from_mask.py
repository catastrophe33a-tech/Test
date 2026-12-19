"""Word masks -> T_word_height.png, the clay's impression (ART_DIRECTION.md section 19.1-19.2).

    python3 blender/scripts/heightmap_from_mask.py        (numpy + zlib only: runs in Blender's Python too)

Reads blender/textures/mask_word.raw and mask_letters.raw (exp01-kuwwirat/tools/make_word_mask.js) and
world.json -> word. Height in r:
    letters   pressed in to -impressionDepth (0.5 r), diacritics to -diacriticImpressionDepth (0.3 r)
    walls     soft over wallSoftness (0.2 r): a Gaussian of the mask, so thin strokes press shallower
    burr      +burrHeight (0.1 r) at a straight edge: clay pushed up just outside every wall, gone by
              wallSoftness + shoulderSoftness
Writes T_word_height.png (16-bit greyscale, row 0 = field.zMin), T_word_height.json (the range, and the
Displace modifier's strength and mid level that turn it back into r), a lamp-lit relief preview, and
T_word_envelope.npy: the surface the tail of the strip lies on (strip_math.clay_height). Paper bridges the
hollows and rides over the burrs, so it is the clay's upper envelope under a strip's half-width, smoothed.
"""
from __future__ import annotations

import json
import math
import os
import struct
import sys
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spec_io import load_spec  # noqa: E402

TEX = os.path.normpath(os.path.join(HERE, "..", "textures"))
WALL_SIGMA_PER_WIDTH = 1 / 2.56  # a Gaussian edge goes 10% -> 90% over 2.56 sigma
ENVELOPE_POOL = 16  # px of the full map per envelope cell (0.055 r)
ENVELOPE_MARGIN = 0.6  # r past the strip's half-width (2 sigma of smoothing), so it never dips under a burr
ENVELOPE_SMOOTH = 0.3  # r, Gaussian sigma: paper bends no tighter than about 0.5 r over a burr
BURR_KNEE = 0.25  # where burrs meet, they may rise at most 25% above a straight edge's


# ------------------------------------------------------------------ PNG (writer only; filter 0 rows)
def _chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png_gray(path: str, img: np.ndarray, level: int = 6) -> None:
    """uint8 or uint16 greyscale, top row first."""
    if img.dtype == np.uint16:
        depth, raw = 16, img.astype(">u2")
    elif img.dtype == np.uint8:
        depth, raw = 8, img
    else:
        raise TypeError(img.dtype)
    h, w = img.shape
    rows = np.zeros((h, 1 + raw.shape[1] * raw.itemsize), dtype=np.uint8)
    rows[:, 1:] = np.ascontiguousarray(raw).view(np.uint8).reshape(h, -1)
    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n")
        fh.write(_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, depth, 0, 0, 0, 0)))
        fh.write(_chunk(b"IDAT", zlib.compress(rows.tobytes(), level)))
        fh.write(_chunk(b"IEND", b""))


# ------------------------------------------------------------------ blur
def _box(a: np.ndarray, r: int, axis: int) -> np.ndarray:
    """Box mean of radius r along an axis, edges clamped. float32 in, float32 out."""
    if r <= 0:
        return a
    pad = [(0, 0), (0, 0)]
    pad[axis] = (r + 1, r)
    p = np.pad(a, pad, mode="edge")
    c = np.cumsum(p, axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * r + 1)).astype(np.float32)


def gaussian(a: np.ndarray, sigma_px: float) -> np.ndarray:
    """Three box passes per axis (close to a Gaussian, deterministic, no scipy)."""
    w = math.sqrt(12 * sigma_px * sigma_px / 3 + 1)
    r = max(0, int(round((w - 1) / 2)))
    out = a.astype(np.float32)
    for axis in (0, 1):
        for _ in range(3):
            out = _box(out, r, axis)
    return out


def burr_gain(depth: float, burr: float, s_wall: float, s_wide: float) -> float:
    """The burr term's gain, so that a long straight edge reaches exactly +burr.
    Across such an edge (inside at x < 0): walls = 1 - Phi(x/s_wall); ring = Phi(x/s_wall) - Phi(x/s_wide),
    normalised to peak 1. The profile -depth*walls + g*ring is solved for max = burr by bisection.
    Curves and corners then come out a little higher or lower, as pressed clay does."""
    phi = np.vectorize(lambda t: 0.5 * (1 + math.erf(t / math.sqrt(2))))
    x = np.linspace(-8 * s_wall, 8 * s_wide, 8001)
    walls = 1 - phi(x / s_wall)
    ring = phi(x / s_wall) - phi(x / s_wide)
    ring /= ring.max()
    lo, hi = 0.0, 10.0 * burr + depth
    for _ in range(60):
        g = 0.5 * (lo + hi)
        if np.max(-depth * walls + g * ring) < burr:
            lo = g
        else:
            hi = g
    return 0.5 * (lo + hi), float(np.max(phi(x / s_wall) - phi(x / s_wide)))


def write_envelope(h: np.ndarray, ppr: float, field: dict) -> None:
    k = ENVELOPE_POOL
    H, W = h.shape
    up = np.maximum(h, 0.0)
    pad_h, pad_w = (-H) % k, (-W) % k
    up = np.pad(up, ((0, pad_h), (0, pad_w)))
    coarse = up.reshape(up.shape[0] // k, k, up.shape[1] // k, k).max(axis=(1, 3))
    cell = k / ppr
    reach = load_spec()["world"]["strip"]["width"] / 2 + ENVELOPE_MARGIN  # 0.85 r at width 0.5, 1.0 at 0.8
    n = int(math.ceil(reach / cell))
    yy, xx = np.mgrid[-n : n + 1, -n : n + 1]
    disk = (xx * xx + yy * yy) * cell * cell <= reach**2
    pc = np.pad(coarse, n)
    env = np.zeros_like(coarse)
    for dy, dx in zip(*np.nonzero(disk)):
        np.maximum(env, pc[dy : dy + coarse.shape[0], dx : dx + coarse.shape[1]], out=env)
    env = gaussian(env, ENVELOPE_SMOOTH / cell)
    env[env < 1e-5] = 0.0
    np.save(os.path.join(TEX, "T_word_envelope.npy"), env.astype(np.float32))
    with open(os.path.join(TEX, "T_word_envelope.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump({"$comment": "strip_math.clay_height samples this (bilinear, cell centres). Height in r; 0 outside.",
                   "file": "T_word_envelope.npy", "shape": list(env.shape), "cellR": cell,
                   "xMin": field["xMin"], "zMin": field["zMin"], "max": float(env.max())}, fh, indent=1, sort_keys=True)
        fh.write("\n")


def main():
    world = load_spec()["world"]["word"]
    with open(os.path.join(TEX, "word_mask.json"), encoding="utf-8") as fh:
        meta = json.load(fh)
    W, H, ppr = meta["widthPx"], meta["heightPx"], meta["pxPerR"]
    word = np.fromfile(os.path.join(TEX, meta["files"]["word"]), dtype=np.uint8).reshape(H, W).astype(np.float32) / 255
    letters = np.fromfile(os.path.join(TEX, meta["files"]["letters"]), dtype=np.uint8).reshape(H, W).astype(np.float32) / 255
    marks = np.clip(word - letters, 0.0, 1.0)

    s_wall = world["wallSoftness"] * ppr * WALL_SIGMA_PER_WIDTH
    s_shoulder = world["shoulderSoftness"] * ppr * WALL_SIGMA_PER_WIDTH
    L = gaussian(letters, s_wall)
    D = gaussian(marks, s_wall)
    walls = np.maximum(L, D)
    # The burr: clay displaced outward, a band just outside every wall. A wider blur of the pressed area
    # (wall plus shoulder) minus the wall blur: zero inside, peaks a little past the wall, gone by the
    # shoulder. Its gain is set so a straight edge peaks at exactly burrHeight.
    s_wide = s_wall + s_shoulder
    gain, ring_peak = burr_gain(world["impressionDepth"], world["burrHeight"], s_wall, s_wide)
    ring = np.clip(gaussian(word, s_wide) - gaussian(word, s_wall), 0.0, None) / ring_peak
    # Where two walls are close (counters, the gap between letters) their burrs add. Let the sum pass a
    # straight edge's height, but bend it over smoothly (slope 1 at 1, toward a ceiling of 1 + KNEE).
    over = ring > 1
    ring[over] = 1 + BURR_KNEE * (1 - np.exp(-(ring[over] - 1) / BURR_KNEE))
    h = -np.maximum(world["impressionDepth"] * L, world["diacriticImpressionDepth"] * D) + gain * ring
    del L, D, ring

    lo, hi = float(h.min()), float(h.max())
    q = np.round((h - lo) / (hi - lo) * 65535).astype(np.uint16)
    write_png_gray(os.path.join(TEX, "T_word_height.png"), q)
    side = {
        "$comment": "Written by blender/scripts/heightmap_from_mask.py. value v in [0, 1] -> height h = lo + v * (hi - lo), in r.",
        "file": "T_word_height.png", "widthPx": W, "heightPx": H, "pxPerR": ppr, "field": meta["field"],
        "rowOrder": meta["rowOrder"].replace("uint8, one byte per pixel, no header", "16-bit PNG"),
        "lo": lo, "hi": hi,
        "displace": {"strength": hi - lo, "midLevel": -lo / (hi - lo), "colourSpace": "Non-Color"},
        "sigmaPx": {"wall": s_wall, "shoulder": s_shoulder, "burrWide": s_wide}, "burrGain": gain,
    }
    with open(os.path.join(TEX, "T_word_height.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(side, fh, indent=1, sort_keys=True)
        fh.write("\n")

    write_envelope(h, ppr, meta["field"])

    # Relief preview, lit from the spec lamp's direction (grazing), at 1/8 size.
    k = 8
    small = h[: H - H % k, : W - W % k].reshape(H // k, k, W // k, k).mean(axis=(1, 3))
    gz, gx = np.gradient(small, k / ppr)  # d/dz (rows), d/dx (columns), in r per r
    n = np.stack([-gx, np.ones_like(gx), -gz], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    lamp = np.array(load_spec()["world"]["lamp"]["directionToLamp"], float)
    lamp /= np.linalg.norm(lamp)
    shade = np.clip(n @ lamp, 0, 1)
    shade = (shade / max(shade.max(), 1e-9)) ** 0.8
    write_png_gray(os.path.join(TEX, "T_word_height_relief.png"), (shade * 255).astype(np.uint8))
    print(json.dumps({"lo": lo, "hi": hi, "size": [W, H], "sigma_px": side["sigmaPx"]}))


if __name__ == "__main__":
    main()
