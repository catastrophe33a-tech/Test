"""The bounce pulse (ART_DIRECTION.md sections 9, 18): what the clay under the ball receives from it, per frame.

Pure numpy. Used by bake_bounce.py (the per-frame value that drives L_bounce) and review_m3.py (the curve and its stats).
Per frame from f150 to the stillness: the outermost wound strip points are binned into 900 directions round S; each
lit (faces the lamp) and downward (faces the clay) direction is weighted, and given the front face's albedo at its s
(T_strip_paint.json). bounce = mean albedo x lit cover.
"""
from __future__ import annotations

import math

import numpy as np


def fibonacci_dirs(n):
    i = np.arange(n) + 0.5
    phi = np.arccos(1 - 2 * i / n)
    th = math.pi * (1 + 5 ** 0.5) * i
    return np.column_stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)])  # y-up


def bounce(spec, rig, paint):
    """Per frame from f150 to the stillness: what the clay receives as bounce from the ball, up to a constant."""
    alb = np.array(paint["albedoAlongS"]["linearLuminance"])
    alb_s = (np.arange(len(alb)) + 0.5) * paint["albedoAlongS"]["stepR"]
    lamp = np.array(spec["world"]["lamp"]["position"], float)
    Lhat = (lamp - rig.S) / np.linalg.norm(lamp - rig.S)
    bins = fibonacci_dirs(900)
    tl = spec["timeline"]
    f0, f1 = 150, tl["events"]["stillness"][0]
    rows = []
    for f in range(f0, f1 + 1):
        st = rig.state(f)
        w = st.wound
        if w.sum() < 10:
            rows.append((f, None))
            continue
        rel = st.centre[w] - rig.S
        rad = np.linalg.norm(rel, axis=1)
        d = rel / rad[:, None]
        b = np.argmax(d @ bins.T, axis=1)
        outer = np.full(len(bins), -1)
        best = np.full(len(bins), -1.0)
        for k in np.argsort(rad):  # increasing radius: the last write per bin is the outermost
            outer[b[k]] = k
            best[b[k]] = rad[k]
        has = outer >= 0
        dirs = bins[has]
        a = np.interp(st.s[w][outer[has]], alb_s, alb)
        wgt = np.clip(dirs @ Lhat, 0, None) * np.clip(-dirs[:, 1] + 0.2, 0, None)  # lit, and seen from the clay
        cover = wgt.sum() / max(1e-9, (np.clip(bins @ Lhat, 0, None) * np.clip(-bins[:, 1] + 0.2, 0, None)).sum())
        rows.append((f, {"albedo": float((a * wgt).sum() / max(1e-9, wgt.sum())), "cover": float(cover)}))
    good = [(f, r) for f, r in rows if r]
    vals = np.array([r["albedo"] * r["cover"] for _, r in good])  # what the clay receives, up to a constant
    fr = np.array([f for f, _ in good])
    b3 = (fr >= 168) & (fr <= 228)
    v3 = vals[b3]
    # Alternations: local extrema of the B3 curve that differ from their neighbours by > 10% of the mean.
    ext, last = 0, None
    for i in range(1, len(v3) - 1):
        if (v3[i] - v3[i - 1]) * (v3[i + 1] - v3[i]) < 0:
            if last is None or abs(v3[i] - last) > 0.1 * v3.mean():
                ext += 1
                last = v3[i]
    out = {"frames": {int(f): {"albedo": round(r["albedo"], 4), "litCover": round(r["cover"], 4), "bounce": round(float(v), 4)}
                      for (f, r), v in zip(good, vals)},
           "B3": {"mean": round(float(v3.mean()), 4), "min": round(float(v3.min()), 4), "max": round(float(v3.max()), 4),
                  "swing": round(float((v3.max() - v3.min()) / v3.mean()), 3), "alternations": ext},
           "paperAlbedo": round(float(alb.max()), 4), "inkAlbedo": round(float(alb.min()), 4)}
    return out
