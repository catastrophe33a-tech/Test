"""The things the splinters turn into. All of them are drawn here, in units: the frame is 9 wide and 16 high, y up, z away.

A shape is a list of parts. A part has polygons to add, polygons to cut, optional Arabic words to cut out,
and a function that says how deep each point lies.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from scipy.spatial.transform import Rotation

RES = 80
XW, YH = 12, 18
HERE = os.path.dirname(os.path.abspath(__file__))
CAIRO = os.path.join(HERE, "fonts", "Cairo-Black.ttf")
W, H, GAPX, GAPY = 3.92, 3.72, .26, .30


def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

def arc(cx, cy, rx, ry, a0, a1, n=40):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cy + ry * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

def flat(z): return lambda x, y: np.full_like(x, z)

def part(add, cut=(), words=(), z=0., depth=.5):
    return dict(add=list(add), cut=list(cut), words=list(words), z=z if callable(z) else flat(z), depth=depth)


def letter(ch):
    s, m = 1.28, W / 2
    if ch == "T": return [[(0, H), (W, H), (W, H - s), (m + .69, H - s), (m + .69, 0), (m - .69, 0), (m - .69, H - s), (0, H - s)]], []
    if ch == "L": return [[(0, 0), (0, H), (1.38, H), (1.38, s), (W, s), (W, 0)]], []
    if ch == "A":
        return [[(0, 0), (1.12, H), (W - 1.12, H), (W, 0), (W - 1.33, 0), (W - 1.47, .62), (1.47, .62), (1.33, 0)]], [
            [(1.66, 1.52), (m - .07, 2.66), (m + .07, 2.66), (W - 1.66, 1.52)]]
    pts = []
    for i in range(120):
        a = 2 * math.pi * i / 120; c, d = math.cos(a), math.sin(a)
        pts.append((m + m * math.copysign(abs(c) ** .62, c), H / 2 + .1 + (H / 2 - .1) * math.copysign(abs(d) ** .62, d)))
    return [pts, [(2.45, 1.0), (3.30, 1.35), (W + .10, -.42), (W - 1.10, -.42)]], [rect(m - .17, 1.4, m + .17, 2.5)]

def word():
    out = []
    for i, ch in enumerate("TALAQA"):
        ox = -W - GAPX / 2 if i % 2 == 0 else GAPX / 2
        oy = (1 - i // 2) * (H + GAPY) - H / 2
        mv = lambda ps: [[(x + ox, y + oy) for x, y in p] for p in ps]
        a, c = letter(ch)
        out.append(part(mv(a), mv(c), depth=.7))
    return out

def logo():
    """A bullet standing up, with the T of TALAQA cut out of it."""
    r = 2.35
    body = [(-r, -2.3)] + [(-r, .6)] + [(-r * math.cos(a) ** .8, .6 + 4.3 * math.sin(a)) for a in np.linspace(0.02, math.pi / 2, 30)] \
        + [(r * math.cos(a) ** .8, .6 + 4.3 * math.sin(a)) for a in np.linspace(math.pi / 2, 0.02, 30)] + [(r, .6), (r, -2.3)]
    t = [(-1.45, 1.75), (1.45, 1.75), (1.45, .75), (.5, .75), (.5, -1.65), (-.5, -1.65), (-.5, .75), (-1.45, .75)]
    dome = lambda x, y: 1.5 * (1 - np.sqrt(np.clip(1 - (x / (r * 1.03)) ** 2, 0, 1)))
    return [part([body], [t], z=dome), part([rect(-r, -3.45, r, -2.62)], z=dome), part([rect(-r - .3, -4.5, r + .3, -3.72)], z=dome)]

def banner():
    """A street banner: cloth tied between two poles."""
    top = [(x, 2.75 - .28 * math.sin(math.pi * (x + 3.55) / 7.1)) for x in np.linspace(-3.55, 3.55, 25)]
    bot = [(x, -1.75 - .28 * math.sin(math.pi * (x + 3.55) / 7.1)) for x in np.linspace(3.55, -3.55, 25)]
    rope = lambda x0, y0, x1, y1: [(x0, y0 - .06), (x1, y1 - .06), (x1, y1 + .06), (x0, y0 + .06)]
    return [part([top + bot], words=[("طلقة", 0, .28, 6.0)], depth=.25),
            part([rect(-4.3, -7.4, -4.02, 5.6), rect(4.02, -7.4, 4.3, 5.6), arc(-4.16, 5.75, .27, .27, 0, 2 * math.pi), arc(4.16, 5.75, .27, .27, 0, 2 * math.pi)], depth=.3),
            part([rope(-4.1, 3.5, -3.5, 2.7), rope(3.5, 2.7, 4.1, 3.5), rope(-4.1, -2.4, -3.5, -1.7), rope(3.5, -1.7, 4.1, -2.4)], depth=.12)]

def shop():
    """A shop front: sign, striped awning that sticks out, window, door and step."""
    p = [part([rect(-3.95, 3.15, 3.95, 5.6)], words=[("طلقة", 0, 4.38, 4.3)], z=-.25, depth=.5)]
    aw = lambda x, y: -.35 - 1.5 * np.clip((2.95 - y) / 1.75, 0, 1.2)
    n = 9; w = 8.4 / n
    st = []
    for i in range(0, n, 2):
        x0, x1 = -4.2 + i * w, -4.2 + (i + 1) * w
        k = .90
        st.append([(x0 * k, 2.95), (x1 * k, 2.95), (x1, 1.35)] + arc((x0 + x1) / 2, 1.35, w / 2, .42, 0, -math.pi, 14) + [(x0, 1.35)])
    p.append(part(st, z=aw, depth=.16))
    bul = [(-2.05, -2.2), (-2.05, -.9)] + arc(-1.5, -.9, .55, 1.15, math.pi, 0, 20) + [(-.95, -.9), (-.95, -2.2)]
    p.append(part([rect(-3.95, -4.6, .75, 1.6)], [rect(-3.55, -3.35, .35, 1.6)], depth=.5))
    p.append(part([bul, rect(-2.15, -2.75, -.85, -2.38)], z=.55, depth=.3))
    p.append(part([rect(1.05, -4.6, 3.95, 1.6)], [rect(1.5, -1.0, 3.5, 1.6), rect(3.05, -2.3, 3.3, -1.45)], depth=.4))
    p.append(part([rect(-4.3, -5.25, 4.3, -4.72)], z=-.5, depth=.8))
    return p

def offer():
    """A price tag on a string, with a percent sign."""
    tag = [(-1.25, 4.1), (1.25, 4.1), (2.75, 2.6), (2.75, -4.4), (-2.75, -4.4), (-2.75, 2.6)]
    ring = lambda cx, cy: arc(cx, cy, .82, .98, 0, 2 * math.pi)
    dot = lambda cx, cy: arc(cx, cy, .27, .42, 0, 2 * math.pi)
    slash = [(-1.75, -3.45), (-.95, -3.45), (1.75, 1.75), (.95, 1.75)]
    p = [part([tag], [arc(0, 3.2, .42, .42, 0, 2 * math.pi), slash, ring(-1.2, .72), ring(1.2, -2.4)], depth=.4),
         part([dot(-1.2, .72), dot(1.2, -2.4)], depth=.4),
         part([[(-.07, 3.35), (.07, 3.35), (.30, 9), (.16, 9)], [(-.07, 3.35), (.07, 3.35), (-.16, 9), (-.30, 9)]], z=.15, depth=.12)]
    return p

SHAPES = [word, logo, banner, shop, offer]


def px(p): return [((x + XW / 2) * RES, (YH / 2 - y) * RES) for x, y in p]

def mask(p, rng):
    im = Image.new("L", (XW * RES, YH * RES), 0); d = ImageDraw.Draw(im)
    for q in p["add"]: d.polygon(px(q), fill=255)
    for q in p["cut"]: d.polygon(px(q), fill=0)
    for text, cx, cy, width in p["words"]:
        f = ImageFont.truetype(CAIRO, 400)
        l, t, r, b = d.textbbox((0, 0), text, font=f, direction="rtl", language="ar")
        f = ImageFont.truetype(CAIRO, 400 * width * RES / (r - l))
        l, t, r, b = d.textbbox((0, 0), text, font=f, direction="rtl", language="ar")
        x, y = px([(cx, cy)])[0]
        d.text((x - (l + r) / 2, y - (t + b) / 2), text, font=f, fill=0, direction="rtl", language="ar")
    m = np.asarray(im, np.float32)
    # edges as if cut by hand
    n = [ndi.gaussian_filter(rng.normal(0, 1, m.shape), 26) for _ in range(2)]
    n = [v / v.std() * .028 * RES for v in n]
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    return ndi.map_coordinates(m, [yy + n[0], xx + n[1]], order=1) > 127


def darts(rng, sdf, rmin, margin, tries):
    ys, xs = np.nonzero(sdf > margin)
    if not len(xs): return np.zeros((0, 2))
    tries = min(tries, int(len(xs) / RES ** 2 / rmin ** 2 * 7) + 50)
    k = rng.integers(0, len(xs), tries)
    P = np.stack([(xs[k] + rng.random(tries)) / RES - XW / 2, YH / 2 - (ys[k] + rng.random(tries)) / RES], 1)
    grid, out = {}, []
    for x, y in P:
        gx, gy = int(x / rmin + 1000), int(y / rmin + 1000)
        if all((x - q[0]) ** 2 + (y - q[1]) ** 2 > rmin * rmin for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid.get((gx + i, gy + j), ())):
            grid.setdefault((gx, gy), []).append((x, y)); out.append((x, y))
    return np.array(out).reshape(-1, 2)


def quats(ax, up):
    x = ax / (np.linalg.norm(ax, axis=1, keepdims=True) + 1e-9)
    z = up - (up * x).sum(1, keepdims=True) * x; z /= np.linalg.norm(z, axis=1, keepdims=True) + 1e-9
    return Rotation.from_matrix(np.stack([x, np.cross(z, x), z], 2)).as_quat()


def sample(shape, k, n, rng):
    """n pieces lying on a shape: place, turn, size and which part each belongs to. The front skin comes first."""
    skin, rest = [], []
    for pi, p in enumerate(shape):
        m = mask(p, rng)
        sdf = (ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m)) / RES
        gy, gx = np.gradient(ndi.gaussian_filter(sdf, 3))
        look = lambda f, q: ndi.map_coordinates(f, [(YH / 2 - q[:, 1]) * RES, (q[:, 0] + XW / 2) * RES], order=1, mode="nearest")
        for rmin, a, b, size, front in [(.064, -.04, .03, 1., 1), (.082, .05, .15, 1.2, 1), (.10, .3, .45, 1.5, 0), (.11, .9, 1., 1.6, 0), (-1, .1, 1., 1.05, 0)]:
            thin = p["depth"]
            if rmin < 0: q = darts(rng, np.where(sdf < .12, sdf, -1), .05, .03, 90000)
            else: q = darts(rng, sdf, rmin, .032 * size, 200000)
            if not len(q): continue
            u = rng.uniform(a, b, len(q)); z = p["z"](q[:, 0], q[:, 1]) + (u if front else u * thin)
            d = look(sdf, q); g = np.stack([look(gx, q), -look(gy, q)], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
            x, y = q.T
            if k == 0: ang = -1.09 + .45 * np.sin(x * .9 + y * .5)              # along the path of the shot
            elif k == 1: ang = np.pi / 2 + .22 * x                             # up the bullet
            elif k == 2: ang = .35 * np.sin(x * 1.3 + y)                       # weave of the cloth
            elif k == 3: ang = np.where(y > 3.1, 0, np.pi / 2) + 0 * x
            else: ang = np.arctan2(y - 3.2, x) + .5
            ang = ang + rng.normal(0, .17, len(q))
            tang = np.stack([-g[:, 1], g[:, 0]], 1); fl = np.stack([np.cos(ang), np.sin(ang)], 1)
            tang *= np.sign((tang * fl).sum(1, keepdims=True) + 1e-9)
            e = np.clip(1 - (d - .045) / .09, 0, 1)[:, None]
            ax = np.concatenate([fl * (1 - e) + tang * e, rng.normal(0, .15, (len(q), 1))], 1)
            qu = quats(ax, np.concatenate([rng.normal(0, .5, (len(q), 2)), -np.ones((len(q), 1))], 1))
            le = np.clip(rng.lognormal(math.log(.155), .2, len(q)), .09, .24) * size * np.where(e[:, 0] > .5, .8, 1)
            (skin if front else rest).append(np.column_stack([q, z, qu, le, np.full(len(q), pi), u if front else np.full(len(q), .4)]))
    skin = np.concatenate(skin); rest = np.concatenate(rest)
    rng.shuffle(rest)
    a = np.concatenate([skin, rest])
    if len(a) < n: a = np.concatenate([a, rest[rng.integers(0, len(rest), n - len(a))]])
    print(f"shape {k}: skin {len(skin)}, all {len(skin) + len(rest)}, used {n}", flush=True)
    return a[:n]


def outlines(shape):
    """The same drawing as pencil strokes, in space."""
    out = []
    for p in shape:
        for q in p["add"] + p["cut"]:
            q = np.array(list(q) + [q[0]], float)
            seg = np.linalg.norm(np.diff(q, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
            if s[-1] < 1.2: continue
            u = np.linspace(0, s[-1], max(int(s[-1] / .12), 8))
            x, y = np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])
            out.append(np.stack([x, y, p["z"](x, y) - .03], 1))
    return out
