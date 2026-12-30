"""Glyph outlines from the font files, and the jagged break-up of each letter."""
import math, random
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely import set_precision
from scipy.spatial import Voronoi

EM = 1 / 700.0


def _flatten(glyphset, name, n=9):
    pen = DecomposingRecordingPen(glyphset)
    glyphset[name].draw(pen)
    loops, cur = [], []
    for op, a in pen.value:
        if op == "moveTo":
            cur = [a[0]]
        elif op == "lineTo":
            cur.append(a[0])
        elif op == "qCurveTo":
            pts = list(a)
            p0 = cur[-1]
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[i + 1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                for k in range(1, n + 1):
                    u = k / n
                    cur.append(tuple((1 - u) ** 2 * p0[j] + 2 * u * (1 - u) * c[j] + u * u * e[j] for j in (0, 1)))
                p0 = e
        elif op == "curveTo":
            p0, (c1, c2, e) = cur[-1], a
            for k in range(1, n + 1):
                u = k / n
                cur.append(tuple((1 - u) ** 3 * p0[j] + 3 * u * (1 - u) ** 2 * c1[j] + 3 * u * u * (1 - u) * c2[j] + u ** 3 * e[j] for j in (0, 1)))
        elif op in ("closePath", "endPath"):
            if len(cur) > 2:
                loops.append(cur)
            cur = []
    return loops


def word(path, text="TALAQA", gap=0.0):
    font = TTFont(path)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    x, out = 0.0, []
    for ch in text:
        name = cmap[ord(ch)]
        shape = Polygon()
        for lp in sorted(_flatten(gs, name), key=lambda l: -abs(Polygon(l).area)):
            shape = shape.symmetric_difference(Polygon(lp).buffer(0))
        shape = set_precision(shape.simplify(0.8), 0.01)
        shape = _scale(shape, x)
        out.append(shape)
        x += gs[name].width * EM + gap
    left = out[0].bounds[0]
    return [_shift(s, -left) for s in out]


def _scale(g, dx):
    from shapely.affinity import affine_transform
    return affine_transform(g, [EM, 0, 0, EM, dx, 0])


def _shift(g, dx):
    from shapely.affinity import translate
    return translate(g, dx, 0)


def polys(g):
    if g.geom_type == "Polygon":
        return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]


def _jag(a, b, rng, depth=3):
    """Torn-board edge: midpoint displacement."""
    pts = [a, b]
    amp = 0.13
    for _ in range(depth):
        nxt = [pts[0]]
        for p, q in zip(pts, pts[1:]):
            dx, dy = q[0] - p[0], q[1] - p[1]
            o = rng.uniform(-amp, amp)
            u = rng.uniform(0.38, 0.62)
            nxt += [(p[0] + dx * u - dy * o, p[1] + dy * u + dx * o), q]
        pts = nxt
        amp *= 0.85
    return pts


def shatter(shape, zb, seed, n=95):
    """Small pieces along the bullet's path, large ones away from it."""
    rng = random.Random(seed)
    x0, y0, x1, y1 = shape.bounds
    sites = []
    tries = 0
    while len(sites) < n and tries < 20000:
        tries += 1
        x, y = rng.uniform(x0 - .02, x1 + .02), rng.uniform(y0 - .02, y1 + .02)
        d = abs(y - zb)
        if rng.random() > 0.10 + math.exp(-(d / 0.17) ** 2):
            continue
        if shape.distance(Point(x, y)) > 0.03:
            continue
        r = 0.030 + 0.34 * min(d, 0.6)
        if any((x - a) ** 2 + (y - b) ** 2 < r * r for a, b in sites):
            continue
        sites.append((x, y))
    far = 9
    v = Voronoi(np.array(sites + [(-far, -far), (far + 9, -far), (-far, far), (far + 9, far)]))
    lines = []
    for a, b in v.ridge_vertices:
        if a < 0 or b < 0:
            continue
        p, q = tuple(v.vertices[a]), tuple(v.vertices[b])
        seg = LineString([p, q])
        if seg.length > 4:
            c = seg.intersection(box(x0 - .3, y0 - .3, x1 + .3, y1 + .3))
            if c.is_empty or c.geom_type != "LineString":
                continue
            p, q = c.coords[0], c.coords[-1]
        lines.append(LineString(_jag(p, q, rng)))
    pieces = []
    for poly in polys(shape):
        net = unary_union([poly.boundary] + [l for l in lines if l.intersects(poly)])
        for f in polygonize(net):
            if f.area > 1e-8 and shape.contains(f.representative_point()):
                pieces.append(f)
    return pieces
