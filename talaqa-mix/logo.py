"""The mixed TALAQA logo: six letters from six fonts, on one line. Reads the fonts where they are; nothing is copied.

The restricted fonts have no licence, so anything made with this is a private draft until the owner clears the rights.
"""
import os
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely import affinity
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts")
MIX = [("T", "restricted/traced-kilim/TracedKilim.ttf"), ("A", "restricted/traced-stripes/TracedStripes.ttf"),
       ("L", "cairo/Cairo-Black.ttf"), ("A", "restricted/traced-ink-tiles/TracedInkTiles.ttf"),
       ("Q", "restricted/traced-deco/TracedDeco.ttf"), ("A", "restricted/traced-cutout/TracedCutoutMono.ttf")]
HEIGHT, GAP = 800., 45.

def glyph(ch, path):
    f = TTFont(os.path.join(FONTS, path)); gs = f.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[f.getBestCmap()[ord(ch)]].draw(pen)
    rings, cur = [], []
    for op, a in pen.value:
        if op == "moveTo": cur = [a[0]]
        elif op == "lineTo": cur.append(a[0])
        elif op == "qCurveTo":
            pts = list(a); p0 = np.array(cur[-1], float)
            for i in range(len(pts) - 1):
                c = np.array(pts[i], float); e = np.array(pts[-1], float) if i == len(pts) - 2 else (c + pts[i + 1]) / 2
                cur += [tuple((1-t)**2*p0 + 2*t*(1-t)*c + t*t*e) for t in np.linspace(0, 1, 7)[1:]]; p0 = e
        elif op == "curveTo":
            p = [np.array(q, float) for q in (cur[-1],) + a]
            cur += [tuple((1-t)**3*p[0] + 3*t*(1-t)**2*p[1] + 3*t*t*(1-t)*p[2] + t**3*p[3]) for t in np.linspace(0, 1, 9)[1:]]
        elif op in ("closePath", "endPath"):
            if len(cur) > 2: rings.append(cur)
    area = lambda r: sum(x0*y1 - x1*y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1])) / 2
    big = np.sign(area(max(rings, key=lambda r: abs(area(r)))))
    solid = unary_union([Polygon(r).buffer(0) for r in rings if np.sign(area(r)) == big])
    holes = [Polygon(r).buffer(0) for r in rings if np.sign(area(r)) != big]
    g = solid.difference(unary_union(holes)) if holes else solid
    x0, y0, x1, y1 = g.bounds; k = HEIGHT / (y1 - y0)
    return affinity.scale(affinity.translate(g, -x0, -y0), k, k, origin=(0, 0)).simplify(.6)

def rows(g, side):
    """Ink edge of each 8-unit row, so slanted letters can tuck into each other."""
    out = np.full(100, np.nan)
    for i in range(100):
        b = g.intersection(box(-9999, i * 8, 9999, i * 8 + 8))
        if not b.is_empty: out[i] = b.bounds[2 if side else 0]
    return out

def letters():
    """Letters in place, centred on 0, 0; one unit is the letter height."""
    out = []; right = None
    for ch, p in MIX:
        g = glyph(ch, p)
        if right is not None:
            g = affinity.translate(g, float(np.nanmax(right - rows(g, 0)) + GAP))
        out.append(g); right = rows(g, 1)
    x0, x1 = out[0].bounds[0], max(g.bounds[2] for g in out)
    return [affinity.scale(affinity.translate(g, -(x0 + x1) / 2, -HEIGHT / 2), 1 / HEIGHT, 1 / HEIGHT, origin=(0, 0)) for g in out]

if __name__ == "__main__":
    import sys
    from PIL import Image, ImageDraw
    L = letters(); w = L[-1].bounds[2] * 2; k = 330; im = Image.new("L", (int(w * k) + 60, k + 60), 255); d = ImageDraw.Draw(im)
    f = lambda c: [(x * k + im.width / 2, im.height / 2 - y * k) for x, y in c]
    for g in L:
        parts = list(getattr(g, "geoms", [g])); print(len(parts), "parts", sum(len(p.interiors) for p in parts), "holes, smallest", round(min(p.area for p in parts), 5), "width", round(g.bounds[2] - g.bounds[0], 2))
        for p in parts:
            d.polygon(f(p.exterior.coords), fill=0)
            for h in p.interiors: d.polygon(f(h.coords), fill=255)
    print("width", w); im.save(sys.argv[1])
