"""Makes the small font files for the page and the digit outlines for the candles.

    pip install fonttools brotli numpy mapbox_earcut skia-pathops
    python birthday/model/fonts.py
"""
import io
import json
import math
import shutil
from pathlib import Path

import mapbox_earcut
import numpy as np
import pathops
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent.parent
SRC, OUT = HERE.parent / "fonts", HERE / "src/fonts"
OUT.mkdir(exist_ok=True)

latin = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x1E9E, 0x218, 0x219, 0x21A, 0x21B, *range(0x2010, 0x2027), 0x2030, 0x2039, 0x203A, 0x2212, 0xD7, 0x20AC]
arabic = [*range(0x600, 0x700), *range(0x750, 0x780), 0x200C, 0x200D, 0x200E, 0x200F, 0xFDFA, 0xFDFB]


def subset(font, codes, name):
    o = Options()
    o.flavor, o.layout_features, o.hinting, o.notdef_outline = "woff2", ["*"], False, True
    o.name_IDs = ["*"]
    s = Subsetter(o)
    s.populate(unicodes=codes)
    s.subset(font)
    font.flavor = "woff2"
    font.save(OUT / name)
    print(name, (OUT / name).stat().st_size // 1024, "KB")


cairo = TTFont(SRC / "cairo/Cairo-Variable.woff2")
print("Cairo axes", [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in cairo["fvar"].axes])
limits = {"wght": (400, 900)}
if any(a.axisTag == "slnt" for a in cairo["fvar"].axes):
    limits["slnt"] = 0
trimmed = io.BytesIO()                                            # saving and reopening fills in the glyphs that never vary
instancer.instantiateVariableFont(cairo, limits).save(trimmed)
subset(TTFont(trimmed), latin + arabic, "cairo.woff2")
subset(TTFont(SRC / "aref-ruqaa/ArefRuqaa-Bold.woff2"), latin + arabic, "aref-ruqaa.woff2")
subset(TTFont(SRC / "great-vibes/GreatVibes-Regular.woff2"), latin, "great-vibes.woff2")
for folder, name in (("cairo", "OFL-cairo.txt"), ("aref-ruqaa", "OFL-aref-ruqaa.txt"), ("great-vibes", "OFL-great-vibes.txt")):
    shutil.copy(SRC / folder / "OFL.txt", OUT / name)

# ---- digits as outlines, 1 unit = digit height, standing on 0
black = TTFont(SRC / "cairo/Cairo-Black.ttf")
glyphs, cmap = black.getGlyphSet(), black.getBestCmap()


def area(loop):
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(loop, loop[1:] + loop[:1])) / 2


def outline(ch):
    """The digit's loops, outside first. Cairo builds some digits from overlapping shapes, so they are merged."""
    path, pen = pathops.Path(), DecomposingRecordingPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(path.getPen(glyphSet=glyphs))
    path.simplify(fix_winding=True)
    path.draw(pen)
    loops, cur = [], []
    for op, pts in pen.value:
        if op == "moveTo":
            cur = [pts[0]]
        elif op == "lineTo":
            cur.append(pts[0])
        elif op == "qCurveTo":
            p0, pts = cur[-1], list(pts)
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[i + 1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                for k in range(1, 6):
                    t = k / 5
                    cur.append(tuple((1 - t) ** 2 * p0[j] + 2 * t * (1 - t) * c[j] + t * t * e[j] for j in (0, 1)))
                p0 = e
        elif op == "closePath":
            clean = []
            for p in cur:
                if not clean or abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1]) > 2:
                    clean.append(p)
            if abs(clean[0][0] - clean[-1][0]) + abs(clean[0][1] - clean[-1][1]) <= 2:
                clean.pop()
            loops.append(clean)
    loops.sort(key=lambda l: -abs(area(l)))
    return [l if (area(l) < 0) == (i == 0) else l[::-1] for i, l in enumerate(loops)]      # clockwise outside, holes the other way


def crossings(loops, y):
    xs = []
    for l in loops:
        for (x0, y0), (x1, y1) in zip(l, l[1:] + l[:1]):
            if (y0 > y) != (y1 > y):
                xs.append(x0 + (y - y0) / (y1 - y0) * (x1 - x0))
    return sorted(xs)


def make_room(loop):
    """Drops the curve points right beside a sharp outward corner, because the rounded edge needs that space."""
    p = np.array(loop, float)
    after = np.roll(p, -1, 0) - p
    before = np.roll(after, 1, 0)
    turn = np.degrees(np.arctan2(before[:, 0] * after[:, 1] - before[:, 1] * after[:, 0], (before * after).sum(1)))
    corners = p[turn < -50]
    near = [any(0 < math.dist(q, c) < BEVEL * 1.15 for c in corners) for q in p]
    return [q for q, close, t in zip(loop, near, turn) if not close or t < -50]


def front(loops):
    """The flat front of a candle: its outline pulled in by the rounded edge, the same way scene.js does it."""
    inner = []
    for l in loops:
        p = np.array(l, float)
        along = np.roll(p, -1, 0) - p
        after = np.stack([-along[:, 1], along[:, 0]], 1) / np.hypot(*along.T)[:, None]
        before = np.roll(after, 1, 0)
        inner.append(p - (before + after) * (BEVEL / np.maximum(1 + (before * after).sum(1), 0.25))[:, None])
    return [[tuple(q) for q in l] for l in inner]


def triangles(loops):
    points = np.array([p for l in loops for p in l])
    tris = mapbox_earcut.triangulate_float64(points, np.cumsum([len(l) for l in loops]).astype(np.uint32))
    a, b, c = (points[tris[k::3]] for k in range(3))
    covered = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]).sum() / 2
    assert abs(covered + sum(area(l) for l in loops)) < 0.002, "the triangles do not fill the digit"
    return tris.tolist()


BEVEL = 0.042                                                     # the rounded edge, as a share of the digit height
size = max(p[1] for l in outline("1") for p in l)
digits = {}
for ch in "0123456789٠١٢٣٤٥٦٧٨٩":
    loops = outline(ch)
    ys = [p[1] for l in loops for p in l]
    xs = [p[0] for l in loops for p in l]
    grow = 1.75 if ch == "٠" else 1                               # the Arabic zero is a dot: a larger one can hold a wick
    k = grow / size
    x0, y0 = min(xs), min(ys)
    loops = [make_room([(round((x - x0) * k, 3), round((y - y0) * k, 3)) for x, y in l]) for l in loops]
    w, h = (max(xs) - x0) * k, (max(ys) - y0) * k
    cuts = crossings(loops, h - 0.05)
    spans = [(a, b) for a, b in zip(cuts[::2], cuts[1::2])]
    a, b = max(spans, key=lambda s: (s[1] - s[0]) - 0.4 * abs((s[0] + s[1]) / 2 - w / 2))
    digits[ch] = {"w": round(w, 3), "h": round(h, 3), "wick": round((a + b) / 2, 3), "loops": [[c for p in l for c in p] for l in loops],
                  "tris": triangles(front(loops))}
js = "// Digit shapes for the number candles, made by model/fonts.py from Cairo Black. bevel is the rounded edge.\nconst Digits = {\n\"bevel\": " + str(BEVEL) + ",\n" + ",\n".join(
    json.dumps(c, ensure_ascii=False) + ": " + json.dumps(d, separators=(",", ":")) for c, d in digits.items()) + "\n};\n"
(HERE / "src/digits.js").write_text(js)
print("digits.js", len(js) // 1024, "KB", {c: (d["w"], d["h"], d["wick"]) for c, d in digits.items()})
