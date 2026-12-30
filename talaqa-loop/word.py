"""TALAQA as a cloud of small bullets and splinters. The letters are drawn here, no font is used.

Units: the frame is 9 wide and 16 high at the reading distance. y goes up, z goes away from the camera.
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

RES = 120                       # mask pixels per unit
W, H = 3.92, 3.72               # one letter
GAPX, GAPY = 0.26, 0.30
DEPTH = 0.7
HOLE_R = 0.60
HOLE = np.array([-(W + GAPX) / 2, -(H + GAPY) + 0.10])   # in the middle of the Q


def letter(ch):
    """Polygons to add and to cut, in a W by H box with y up."""
    s = 1.28
    m = W / 2
    if ch == "T":
        return [[(0, H), (W, H), (W, H - s), (0, H - s)], [(m - .69, H), (m + .69, H), (m + .69, 0), (m - .69, 0)]], []
    if ch == "L":
        return [[(0, 0), (0, H), (1.38, H), (1.38, 0)], [(0, 0), (W, 0), (W, s), (0, s)]], []
    if ch == "A":
        return [[(0, 0), (1.12, H), (W - 1.12, H), (W, 0)]], [
            [(1.33, -.1), (1.47, .62), (W - 1.47, .62), (W - 1.33, -.1)],
            [(1.66, 1.52), (m - .07, 2.66), (m + .07, 2.66), (W - 1.66, 1.52)]]
    if ch == "Q":
        n, pts = 160, []
        for i in range(n):      # superellipse
            a = 2 * math.pi * i / n
            c, d = math.cos(a), math.sin(a)
            pts.append((m + m * math.copysign(abs(c) ** .62, c), H / 2 + .10 + (H / 2 - .10) * math.copysign(abs(d) ** .62, d)))
        return [pts, [(2.45, 1.0), (3.30, 1.35), (W + .10, -.42), (W - 1.10, -.42)]], [
            [(m - .17, 1.40), (m - .17, 2.50), (m + .17, 2.50), (m + .17, 1.40)]]


def build_mask(rng, shot):
    """The word as it stands, or with the hole and cracks that the bullet leaves."""
    w, h = int(10 * RES), int(15 * RES)
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    px = lambda x, y: ((x + 5) * RES, (7.5 - y) * RES)
    for i, ch in enumerate("TALAQA"):
        ox = (-1 if i % 2 == 0 else 0) * W + (-GAPX / 2 if i % 2 == 0 else GAPX / 2)
        oy = (1 - i // 2) * (H + GAPY) - H / 2
        add, cut = letter(ch)
        for p in add:
            d.polygon([px(ox + x, oy + y) for x, y in p], fill=255)
        for p in cut:
            d.polygon([px(ox + x, oy + y) for x, y in p], fill=0)
    if not shot:
        return np.asarray(im) > 127
    # the shot: a ragged hole with cracks
    n = 90
    pts, ph = [], rng.uniform(0, 6.28, 4)
    for i in range(n):
        a = 2 * math.pi * i / n
        r = HOLE_R * (1 + .05 * math.sin(5 * a + ph[0]) + .05 * math.sin(9 * a + ph[1]) + .03 * math.sin(17 * a + ph[2]))
        pts.append(px(HOLE[0] + r * math.cos(a), HOLE[1] + r * math.sin(a)))
    d.polygon(pts, fill=0)
    for a0, ln in zip([.35, 1.25, 2.05, 2.95, 3.75, 4.55, 5.5], [1.15, .95, 1.25, 1.0, 1.2, .85, .75]):
        a, r, prev = a0, HOLE_R * .8, None
        steps = 7
        L, R = [], []
        for k in range(steps + 1):
            wd = .125 * (1 - k / steps) ** .8
            c, s = math.cos(a), math.sin(a)
            x, y = HOLE[0] + r * c, HOLE[1] + r * s
            L.append(px(x - s * wd, y + c * wd)); R.append(px(x + s * wd, y - c * wd))
            r += (ln + HOLE_R * .2) / steps
            a += rng.uniform(-.13, .13)
        d.polygon(L + R[::-1], fill=0)
    return np.asarray(im) > 127


def darts(rng, sdf, rmin, tries, margin):
    """Evenly spaced random points inside the mask."""
    ys, xs = np.nonzero(sdf > margin)
    pick = rng.integers(0, len(xs), tries)
    P = np.stack([(xs[pick] + rng.random(tries)) / RES - 5, 7.5 - (ys[pick] + rng.random(tries)) / RES], 1)
    grid, out = {}, []
    for x, y in P:
        gx, gy = int(x / rmin + 1000), int(y / rmin + 1000)
        if all((x - q[0]) ** 2 + (y - q[1]) ** 2 > rmin * rmin
               for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid.get((gx + i, gy + j), ())):
            grid.setdefault((gx, gy), []).append((x, y)); out.append((x, y))
    return np.array(out)


def quat_from_axes(ax, up):
    """Quaternions that turn +x to ax with +z as near to up as possible."""
    x = ax / np.linalg.norm(ax, axis=1, keepdims=True)
    z = up - (up * x).sum(1, keepdims=True) * x
    z /= np.linalg.norm(z, axis=1, keepdims=True) + 1e-9
    y = np.cross(z, x)
    from scipy.spatial.transform import Rotation as R
    return R.from_matrix(np.stack([x, y, z], 2)).as_quat()      # x y z w


def build(seed=7):
    rng = np.random.default_rng(seed)
    mask = build_mask(rng, False)
    left = build_mask(rng, True)        # what is still standing after the shot
    sdf = (ndi.distance_transform_edt(mask) - ndi.distance_transform_edt(~mask)) / RES
    smooth = ndi.gaussian_filter(sdf, 5)
    gy, gx = np.gradient(smooth)
    look = lambda f, p: ndi.map_coordinates(f, [(7.5 - p[:, 1]) * RES, (p[:, 0] + 5) * RES], order=1, mode="nearest")
    layers = []                 # xy, z, size, facing depth
    for rmin, tries, z0, z1, size in [(.060, 260000, -.05, .03, 1.0), (.070, 150000, .06, .16, 1.15),
                                      (.090, 90000, .2, .32, 1.5), (.10, 70000, DEPTH - .1, DEPTH, 1.6)]:
        p = darts(rng, sdf, rmin, tries, .034 * size)
        layers.append((p, rng.uniform(z0, z1, len(p)), np.full(len(p), size)))
    p = darts(rng, np.where(sdf < .13, sdf, -1), .035, 160000, .04)      # side walls
    layers.append((p, rng.uniform(.05, DEPTH, len(p)), np.full(len(p), 1.1)))
    xy = np.concatenate([l[0] for l in layers]); z = np.concatenate([l[1] for l in layers])
    size = np.concatenate([l[2] for l in layers])
    n = len(xy)
    d = look(sdf, xy)
    g = np.stack([look(gx, xy), -look(gy, xy)], 1)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
    rel = xy - HOLE
    r = np.linalg.norm(rel, axis=1)
    rad = rel / r[:, None]
    # every piece points away from the shot; pieces on an edge follow the edge so the letters stay sharp
    tang = np.stack([-g[:, 1], g[:, 0]], 1)
    tang *= np.sign((tang * rad).sum(1, keepdims=True) + 1e-9)
    edge = np.clip(1 - (d - .05) / .10, 0, 1)
    ang = np.arctan2(rad[:, 1], rad[:, 0]) + .35 * np.sin(r * 2.1) + rng.normal(0, .16, n)
    flow = np.stack([np.cos(ang), np.sin(ang)], 1)
    dirs = flow * (1 - edge[:, None]) + tang * edge[:, None]
    tilt = rng.normal(0, .16, n)
    ax = np.concatenate([dirs, tilt[:, None]], 1)
    q = quat_from_axes(ax, np.concatenate([rng.normal(0, .5, (n, 2)), -np.ones((n, 1))], 1))
    length = np.clip(rng.lognormal(math.log(.150), .20, n), .09, .23) * size
    length *= np.where(edge > .5, .82, 1)
    kind = np.where(rng.random(n) < .62, 0, rng.integers(1, 5, n))       # 0 bullet, 1..4 splinters

    # tunnel: pieces round the hole are dragged along by the shot
    gone = ndi.distance_transform_edt(left) / RES
    plug = (look(gone, xy) < .045) & (look(ndi.distance_transform_edt(left | ~mask), xy) < .06 * RES) & (r < 2.4)       # knocked out by the bullet
    tun = ~plug & (r < HOLE_R + .6) & (z > .1) & (rng.random(n) < .8)
    extra = 21000                                   # more lining, folded into the hole's edge at rest
    a = rng.uniform(0, 2 * math.pi, extra)
    rr = HOLE_R + .10 + np.abs(rng.normal(0, .16, extra))
    exy = HOLE + np.stack([rr * np.cos(a), rr * np.sin(a)], 1)
    ok = look(sdf, exy) > .05
    exy, a, rr = exy[ok], a[ok], rr[ok]
    m = len(exy)
    eq = quat_from_axes(np.stack([np.cos(a), np.sin(a), rng.normal(0, .3, m)], 1), rng.normal(0, 1, (m, 3)))
    xy = np.concatenate([xy, exy]); z = np.concatenate([z, rng.uniform(.18, DEPTH - .1, m)])
    q = np.concatenate([q, eq]); length = np.concatenate([length, rng.uniform(.12, .22, m)])
    kind = np.concatenate([kind, np.where(rng.random(m) < .75, 0, rng.integers(1, 5, m))])
    tun = np.concatenate([tun, np.ones(m, bool)]); plug = np.concatenate([plug, np.zeros(m, bool)])
    n = len(xy)
    rel = xy - HOLE; r = np.linalg.norm(rel, axis=1); th = np.arctan2(rel[:, 1], rel[:, 0])
    tz = rng.random(n) * 6.3
    groove = np.round(th / (2 * math.pi / 6)) * (2 * math.pi / 6)       # six rifling lands
    tth = np.where(rng.random(n) < .55, groove + rng.normal(0, .13, n), th) + tz * .42
    tr = HOLE_R + .16 + .16 * rng.random(n) + .06 * tz - .10 * np.exp(-((tth - tz * .42 - groove) / .2) ** 2)
    tunnel = np.stack([HOLE[0] + tr * np.cos(tth), HOLE[1] + tr * np.sin(tth), tz], 1)
    tq = quat_from_axes(np.stack([-np.sin(tth) * .38, np.cos(tth) * .38, np.ones(n)], 1) + rng.normal(0, .10, (n, 3)),
                        -np.stack([np.cos(tth), np.sin(tth), np.zeros(n)], 1))

    # where each piece is before the word comes together
    home = np.concatenate([xy, z[:, None]], 1)
    far = rng.random(n) < .22
    a = rng.uniform(0, 2 * math.pi, n)
    R = 1.0 + 8.5 * rng.random(n) ** .75
    wide = np.stack([R * np.cos(a), R * np.sin(a) * 1.35, rng.uniform(-21, 1, n)], 1)
    near = home + np.concatenate([rel / 9 * rng.uniform(1, 4, (n, 1)), np.zeros((n, 1))], 1) \
        + rng.normal(0, 1, (n, 3)) * np.array([1.5, 1.7, 2.6])
    start = np.where(far[:, None], wide, near)
    axis = rng.normal(0, 1, (n, 3)); axis /= np.linalg.norm(axis, axis=1, keepdims=True)
    dist = np.linalg.norm(rel, axis=1)
    arrive = -2.75 + 1.75 * dist / dist.max() + rng.uniform(0, .45, n)   # builds outward from the hole
    # pieces knocked out: about half splash back at the camera, the rest go on with the bullet
    back = rng.random(n) < .55
    out = rel / (r[:, None] + 1e-6) * rng.uniform(.5, 3.4, (n, 1)) + rng.normal(0, .35, (n, 2))
    blast = np.concatenate([out, np.where(back, -rng.uniform(.8, 9.5, n), rng.uniform(2, 9, n))[:, None]], 1)
    f = lambda v: np.ascontiguousarray(v, np.float32)
    return dict(home=f(home), quat=f(q), length=f(length), kind=kind.astype(np.int32), start=f(start), axis=f(axis),
                spin=f(rng.uniform(1.2, 5, n)), arrive=f(arrive), fly=f(rng.uniform(1.3, 2.3, n)),
                tun=tun.astype(np.int32), tunnel=f(tunnel), tquat=f(tq), gloss=f(rng.uniform(.45, 1, n)),
                delay=f(rng.uniform(0, .35, n)), plug=plug.astype(np.int32), blast=f(blast))
