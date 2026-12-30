"""Pencil sketch on the wall and the engraving on the bullet case."""
import math, random
import numpy as np
from scipy.ndimage import gaussian_filter
from shapely.geometry import LineString
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from glyphs import polys

PX = 480                       # pixels per letter height


def _pencil(draw, pts, rng, w=3.0, dark=150, wob=1.3, S=2):
    """One hand-drawn stroke: slow wobble, changing pressure."""
    w, dark = w * 1.45, min(255, dark * 1.3)
    pts = [np.array(p, float) for p in pts]
    dense = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(np.linalg.norm(b - a) / 5))
        dense += [a + (b - a) * i / n for i in range(n)]
    dense.append(pts[-1])
    f1, f2, p1, p2 = rng.uniform(.004, .010), rng.uniform(.02, .035), rng.uniform(0, 6), rng.uniform(0, 6)
    prev = None
    for i, p in enumerate(dense):
        s = i * 5
        off = np.array([math.sin(s * f1 + p1) * wob * 1.6 + math.sin(s * f2 + p2) * wob * .5,
                        math.cos(s * f1 * 1.13 + p2) * wob * 1.6 + math.sin(s * f2 * .9 + p1) * wob * .5])
        q = tuple((p + off) * S)
        press = .72 + .28 * math.sin(s * f1 * 2.1 + p2) + rng.uniform(-.12, .12)
        if prev is not None:
            draw.line([prev, q], fill=int(max(20, min(255, dark * press))), width=max(1, int(w * S * (.75 + .3 * press))))
        prev = q


def sketch(shapes, path, margin=(1.3, 3.3), seed=4):
    W = shapes[-1].bounds[2]
    zmin, zmax = min(s.bounds[1] for s in shapes), max(s.bounds[3] for s in shapes)
    x0, x1, z0, z1 = -margin[0], W + margin[0], zmin - margin[1], zmax + margin[1]
    S = 2
    w, h = int((x1 - x0) * PX), int((z1 - z0) * PX)
    layer = Image.new("L", (w * S, h * S), 0)
    d = ImageDraw.Draw(layer)
    rng = random.Random(seed)
    P = lambda x, z: ((x - x0) * PX, (z1 - z) * PX)
    line = lambda a, b, **k: _pencil(d, [P(*a), P(*b)], rng, **k)
    # guide lines run past the word, like a real layout sketch
    for z in (0.0, 1.0):
        line((-.75, z + .006), (W + .8, z - .008), w=4.2, dark=150)
    line((-.5, .5), (W + .45, .507), w=3, dark=95)
    for s in shapes:
        a, b, c, e = s.bounds
        line((a, -.32 + rng.uniform(-.05, .05)), (a + .004, 1.28 + rng.uniform(-.06, .08)), w=3, dark=110)
        line((c, -.28 + rng.uniform(-.05, .05)), (c - .004, 1.25 + rng.uniform(-.06, .08)), w=3, dark=110)
    # circle and diagonals used to construct the Q and the As
    q = shapes[4].bounds
    cx, cz = (q[0] + q[2]) / 2, (max(q[1], 0) + q[3]) / 2
    r = max(q[2] - q[0], q[3] - max(q[1], 0)) / 2 + .03
    for k in range(2):
        a0 = rng.uniform(0, 6)
        _pencil(d, [P(cx + (r + k * .012) * math.cos(a0 + i / 40 * 6.6), cz + (r - k * .008) * math.sin(a0 + i / 40 * 6.6)) for i in range(41)], rng, w=3.4, dark=125)
    line((cx - .07, cz), (cx + .07, cz), w=3.4, dark=150)
    line((cx, cz - .07), (cx, cz + .07), w=3.4, dark=150)
    # large construction geometry across the sheet
    mx, mz = W / 2, .45
    for rad, dk in ((2.75, 120), (1.72, 85)):
        a0 = rng.uniform(0, 6)
        _pencil(d, [P(mx + rad * math.cos(a0 + i / 120 * 6.5), mz + rad * math.sin(a0 + i / 120 * 6.5)) for i in range(121)], rng, w=3.6, dark=dk, wob=1.8)
    line((mx - 2.5, mz - 2.75), (mx + 2.4, mz + 2.8), w=3, dark=80)
    line((mx + 2.5, mz - 2.7), (mx - 2.4, mz + 2.75), w=3, dark=80)
    line((mx, mz - 3.1), (mx + .01, mz + 3.2), w=3, dark=85)
    # a thumbnail of the bullet, drawn by hand, with an arrow
    ox, oz, k = mx - 1.15, mz + 1.62, 1.15
    prof = [(0, .10), (.05, .10), (.05, .08), (.09, .08), (.09, .10), (.60, .095), (.70, .066), (.80, .066), (.93, .045), (1.05, 0)]
    for rep in range(2):
        for sg in (1, -1):
            _pencil(d, [P(ox + x * k, oz + sg * r * k) for x, r in prof], rng, w=5, dark=215 - 55 * rep, wob=2.2)
    for x, r in ((0, .1), (.09, .1), (.70, .066), (.80, .066)):
        line((ox + x * k, oz - r * k), (ox + x * k, oz + r * k), w=4, dark=190)
    for i in range(12):
        x = .13 + i * .04
        line((ox + x * k, oz - .09 * k), (ox + (x + .035) * k, oz - .02 * k), w=3, dark=140)
    _pencil(d, [P(ox + 1.35 + .75 * u, oz + .02 + .10 * math.sin(u * 5)) for u in np.linspace(0, 1, 14)], rng, w=5, dark=200)
    line((ox + 2.10, oz - .08), (ox + 1.95, oz + .05), w=5, dark=200); line((ox + 2.10, oz - .08), (ox + 1.92, oz - .13), w=5, dark=200)
    # letter outlines, gone over twice
    for s in shapes:
        for poly in polys(s):
            small = poly.area < .02
            for ring in [poly.exterior] + list(poly.interiors):
                pts = [P(*c) for c in ring.coords]
                for k in range(1 if small else 2):
                    j = rng.randrange(len(pts) - 1)
                    loop = pts[j:-1] + pts[:j + 1]
                    _pencil(d, loop, rng, w=4 if small else 8, dark=250 - 50 * k, wob=.9 + 1.0 * k)
    # quick shading inside the letters, left behind once the board is gone
    for s in shapes:
        a, b, c, e = s.bounds
        u = a - (e - b)
        while u < c:
            cut = s.buffer(-.012).intersection(LineString([(u, b), (u + (e - b) * .62, e)]))
            for g in getattr(cut, "geoms", [cut]):
                if g.geom_type == "LineString" and g.length > .05:
                    p, q = g.coords[0], g.coords[-1]
                    o = rng.uniform(-.012, .012)
                    line((p[0] + o, p[1]), (q[0] + o, q[1]), w=4, dark=165, wob=1.6)
            u += rng.uniform(.036, .058)
    # hatching along the right side of each letter: the designer shading the plan
    for s in shapes:
        a, b, c, e = s.bounds
        for i in range(9):
            z = .06 + i * .035
            line((c + .02, z), (c + .02 + rng.uniform(.05, .08), z + .055), w=3.2, dark=130) if c < W - .01 else None
    layer = layer.resize((w, h), Image.LANCZOS)
    grain = np.random.default_rng(seed).normal(0, 1, (h, w)).astype(np.float32)
    grain = gaussian_filter(grain, .8)
    a = np.asarray(layer, np.float32) / 255
    a = a * np.clip(.86 + grain / max(grain.std(), 1e-6) * .30, .1, 1.15)      # graphite skips on the paper tooth
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(path)
    return x0, x1, z0, z1


def engraving(path, font, scratches=260, seed=2):
    """Height map wrapped around the case: u around, v along. White = untouched metal."""
    w, h = 1536, 3072
    im = Image.new("L", (w, h), 200)
    d = ImageDraw.Draw(im)
    rng = random.Random(seed)
    for _ in range(scratches):
        y, x, l = rng.uniform(0, h), rng.uniform(0, w), rng.uniform(30, 420)
        d.line([(x, y), (x + l, y + rng.uniform(-14, 14))], fill=rng.randint(165, 192), width=rng.choice([1, 1, 2]))
    for _ in range(70):
        y, x, l = rng.uniform(0, h), rng.uniform(0, w), rng.uniform(60, 500)
        d.line([(x, y), (x + rng.uniform(-30, 30), y + l)], fill=rng.randint(150, 188), width=rng.choice([1, 2]))
    f = ImageFont.truetype(font, 560)
    word = "طلقة"
    b = f.getbbox(word, direction="rtl", language="ar")
    t = Image.new("L", (b[2] - b[0] + 60, b[3] - b[1] + 60), 0)
    ImageDraw.Draw(t).text((30 - b[0], 30 - b[1]), word, font=f, fill=255, direction="rtl", language="ar")
    t = t.rotate(90, expand=True)
    t = t.resize((t.width, int(t.height * 1.65)), Image.LANCZOS)      # v is stretched on the case
    for k in (0, 1):                       # twice, on opposite sides
        px = int(w * (.25 + .5 * k) - t.width / 2)
        py = int(h * .54 - t.height / 2)
        im.paste(20, (px, py), t)
    im.filter(ImageFilter.GaussianBlur(1.6)).save(path)
