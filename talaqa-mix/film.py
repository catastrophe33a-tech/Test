"""The mixed TALAQA logo, flat: letters are drawn in one by one, a solid metal bullet cuts its way through the drawing of every letter, and the cut closes.

Everything but the bullet is a flat black shape on white. The camera only slides and zooms.

  python film.py --still 1 4 7      python film.py --preview      python film.py
"""
import argparse, math, os, subprocess
from multiprocessing import get_context
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator
from shapely import affinity, segmentize, transform
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
import logo, bullet

T = 8.6
K = 1.53                                        # letter height; the frame is 9 wide and 16 high at zoom 1
COME = [-.22, .32, .78, 1.14, 1.50, 2.02]       # each letter starts to come in
LINE = -.20                                     # height of the shot: through the T's stem, the A's stripes, the Q's fine ring
SHOT = PchipInterpolator([3.05, 3.30, 3.42, 5.20, 5.36, 5.60], [-9, -5.0, -4.2, 4.5, 6.4, 13])      # the bullet's nose
CLOSE, SHUT = 6.35, .60                         # the cut starts to close, and how long that takes
HALF = .285                                     # half the height of the cut
CAM = np.array([    # t, x, y, zoom
    [0.00, -3.25, .25, 2.9], [.35, -3.2, .15, 2.9], [.85, -1.9, .05, 2.7], [1.25, -.7, 0, 2.7], [1.62, .5, 0, 2.7], [2.10, 1.9, 0, 2.7], [2.45, 2.9, 0, 2.5],
    [2.90, 0, 0, 1.0], [3.10, 0, 0, 1.02], [3.42, -3.1, -.1, 2.25], [4.30, -.35, -.1, 2.45], [5.10, 2.4, -.1, 2.25], [5.65, 0, 0, 1.0], [6.35, 0, 0, 1.04],
    [7.10, 0, 0, 1.0], [8.60, 0, 0, 1.05]])
CF = PchipInterpolator(CAM[:, 0], CAM[:, 1:])


def ease(u): u = min(max(u, 0), 1); return 1 - (1 - u) ** 3
def inout(u): u = min(max(u, 0), 1); return u * u * (3 - 2 * u)
def ring(s, f, d): return math.exp(-d * s) * math.sin(f * s) if s > 0 else 0.
def parts(g): return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and not p.is_empty]

def build():
    rng = np.random.default_rng(8); G = [affinity.scale(g, K, K, origin=(0, 0)) for g in logo.letters()]; out = []
    for i, g in enumerate(G):
        g = segmentize(g, .05); x0, y0, x1, y1 = g.bounds; L = dict(g=g, box=(x0, y0, x1, y1))
        # the torn way through, uneven like a real hole
        n = 26; xs = np.linspace(x0 - .1, x1 + .1, n)
        L["way"] = (xs, HALF * (1 + rng.normal(0, .16, n)), HALF * (1 + rng.normal(0, .16, n)))
        # cracks run up and down from the cut
        L["cracks"] = []
        for k in range(5):
            sgn = 1 if k % 2 else -1; x = rng.uniform(x0 + .12 * (x1 - x0), x1 - .1 * (x1 - x0)); a = rng.uniform(-.7, .7); p = [(x, LINE + sgn * HALF * .7)]
            for _ in range(5):
                l = rng.uniform(.07, .16); a += rng.normal(0, .45); p.append((p[-1][0] + l * math.sin(a), p[-1][1] + sgn * l * math.cos(a)))
            L["cracks"].append((x, np.array(p), rng.uniform(.045, .075)))
        # flat chips: what the bullet pushes out of the letter
        ink = g.intersection(box(x0, LINE - HALF, x1, LINE + HALF)); L["chips"] = []
        while len(L["chips"]) < 7:
            x, y = rng.uniform(x0, x1), rng.uniform(LINE - HALF, LINE + HALF)
            if ink.buffer(.02).covers(Polygon([(x, y), (x + .01, y), (x, y + .01)])):
                m = rng.integers(3, 6); a = np.sort(rng.uniform(0, 2 * math.pi, m)); r = rng.uniform(.07, .19) * rng.uniform(.6, 1.1, m)
                if np.max(np.diff(np.append(a, a[0] + 2 * math.pi))) > 2.6: continue
                up = 1 if y > LINE else -1
                L["chips"].append((x, y, np.stack([r * np.cos(a), r * np.sin(a)], 1), rng.uniform(.6, 2.6), up * rng.uniform(1.2, 3.6) + .6, rng.normal(0, 5)))
        out.append(L)
    return out


def enter(i, t, L):
    """How each letter is drawn in, by its own design."""
    g = L["g"]; x0, y0, x1, y1 = L["box"]; s = t - COME[i]
    if s < 0: return None
    if i == 0:              # T, heavy: drops, squashes, stands
        u = s / .36
        if u < 1: return affinity.scale(affinity.translate(g, 0, 5 * (1 - u * u)), .94, 1.10, origin=((x0 + x1) / 2, y0))
        q = -.20 * math.exp(-9 * (s - .36)) * math.cos(24 * (s - .36)); return affinity.scale(g, 1 - q * .6, 1 + q, origin=((x0 + x1) / 2, y0))
    if i == 1:              # A: the triangle slides in, then its stripes shoot up one after another
        xs, ys = x0 + .585 * K, y0 + .50 * K; zone = box(x0 - .1, y0 - .1, xs, ys)
        body = affinity.skew(affinity.translate(g.difference(zone), 5 * (1 - ease(s / .34)), 0), 14 * ring(s - .30, 22, 9), 0, origin=(x1, y0)); st = []
        for k in range(8):
            h = ease((s - .24 - .035 * (7 - k)) / .16)
            if h > 0: st.append(box(x0 + (xs - x0) * k / 8 - .005, y0 - .1, x0 + (xs - x0) * (k + 1) / 8 + .005, y0 + .50 * K * h))
        return unary_union([body, g.intersection(unary_union(st))]) if st else body
    if i == 2:              # L: a line goes up, turns into the foot
        up = box(x0, y0, x0 + .27 * K, y0 + K * ease(s / .22)); return g.intersection(unary_union([up, box(x0, y0, x0 + (x1 - x0) * ease((s - .16) / .22), y0 + .23 * K)]))
    if i == 3:              # round a: rolls in
        d = 4.5 * (1 - ease(s / .42)); return affinity.rotate(affinity.translate(g, d, 0), -d / (K / 2) + .12 * ring(s - .42, 18, 7), origin=((x0 + x1) / 2 + d, 0), use_radians=True)
    if i == 4:              # Q: drawn round like with a compass
        u = inout(s / .50)
        if u >= 1: return g
        a = np.linspace(0, 2 * math.pi * u, 50) + math.radians(250); c = ((x0 + x1) / 2, 0)
        return g.intersection(Polygon([c] + [(c[0] + 3 * math.cos(-b), 3 * math.sin(-b)) for b in a]).buffer(0)) if u > .01 else None
    e = ease(s / .30)       # last a: jumps up from below
    return affinity.rotate(affinity.translate(g, 0, -4 * (1 - e)), .16 * ring(s - .22, 17, 6), origin=(x0, y0), use_radians=True)


def shot(i, t, L):
    """The letter while and after the bullet goes through it. Returns flat shapes to fill."""
    g = L["g"]; x0, y0, x1, y1 = L["box"]; nose = float(SHOT(min(t, 5.6))); c = 1 - inout((t - CLOSE - .035 * i) / SHUT)
    if nose < x0 - .02 or c <= 0:
        k = t - CLOSE - .035 * i - SHUT         # shut: one small bounce
        return [affinity.scale(g, 1 + .05 * ring(k, 26, 9), 1 - .09 * ring(k, 26, 9), origin=((x0 + x1) / 2, 0))] if k > 0 else [g]
    tt = np.linspace(3.05, 5.6, 1500); when = lambda x: float(np.interp(x, SHOT(tt), tt)); s = t - when(x0)
    if i == 1:              # the A's stripes tremble like strings
        xs = x0 + .585 * K; s2 = t - when(x0 + .05)
        def bend(p):
            q = p.copy(); m = (p[:, 0] < xs - .01) & (p[:, 1] < y0 + .5 * K); h = np.clip((y0 + .5 * K - p[:, 1]) / (.5 * K), 0, 1)
            q[:, 0] += m * h ** 1.5 * (.10 * math.exp(-1.7 * s2) * np.sin(30 * s2 - (p[:, 0] - x0) * 9)) * c; return q
        if s2 > 0: g = transform(g, bend).buffer(0)
    xs, up, dn = L["way"]; tip = min(nose, x1 + .1); keep = xs < tip
    if keep.any():
        px = np.append(xs[keep], tip); back = np.clip((tip - px) / .45, 0, 1) ** .5       # the cut follows the bullet's point
        hi = LINE + np.append(up[keep], up[keep][-1]) * back * c; lo = LINE - np.append(dn[keep], dn[keep][-1]) * back * c
        cut = [Polygon(list(zip(px, hi)) + list(zip(px[::-1], lo[::-1]))).buffer(0)]
    else: cut = []
    for x, p, w in L["cracks"]:
        v = ease((t - when(x) - .02) / .22) * c
        if v <= 0: continue
        m = max(int(np.ceil(v * (len(p) - 1))), 1) + 1; q = p[:m]; d = np.gradient(q, axis=0); nn = np.stack([-d[:, 1], d[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
        wd = (w * v * np.linspace(1, 0, m))[:, None]; cut.append(Polygon(np.concatenate([q + nn * wd, (q - nn * wd)[::-1]])).buffer(0))
    if cut: g = g.difference(unary_union(cut))
    out = []; e = max(t - when((x0 + x1) / 2), 0); open_ = (1 - math.exp(-9 * e) * math.cos(17 * e)) * c
    for sgn in (1, -1):     # the two halves are pushed apart
        h = g.intersection(box(-99, LINE, 99, 99) if sgn > 0 else box(-99, -99, 99, LINE))
        if h.is_empty: continue
        out.append(affinity.rotate(affinity.translate(h, 0, sgn * .085 * open_), sgn * (.028 if i % 2 else -.022) * open_, origin=((x0 + x1) / 2, LINE), use_radians=True))
    for x, y, p, vx, vy, w in L["chips"]:
        d = (t - when(x)) * (1 if t < CLOSE else 1)
        if d <= 0: continue
        d = (CLOSE - when(x)) * c ** .8 if t > CLOSE else d
        f = .5 * (1 - math.exp(-5 * d)) + .35 * d; cs, sn = math.cos(w * d), math.sin(w * d); q = p @ np.array([[cs, sn], [-sn, cs]])
        out.append(Polygon(q + [x + vx * f, y + vy * f * 1.5 - 1.9 * d * d]))
    return out


YAW = PchipInterpolator([3.05, 3.5, 4.3, 5.0, 5.6], np.radians([8, 24, -20, 26, 44]))     # the bullet turns to us, away, and to us again
PITCH = PchipInterpolator([3.05, 3.8, 4.6, 5.6], np.radians([0, -3, 3, 0]))

def solid(acc, t, cx, cy, f, jx, jy):
    """Put the bullet into a picture of flat shapes: in front of the ink where it is nearer than the paper, with its shadow on the paper."""
    p = int(.35 * f); H0, W0 = acc.shape[:2]; full = acc; acc = np.pad(acc, ((p, p), (p, p), (0, 0)), constant_values=1); H, W = acc.shape[:2]     # room around the frame, so the shadow is not cut
    n = float(SHOT(t)); m = .45
    x0, x1 = n - bullet.LEN * 1.15 - m, n + m; y1, y0 = LINE + .75, LINE - .85
    i0, i1 = max(int((x0 - cx) * f + W / 2), 0), min(int((x1 - cx) * f + W / 2), W); j0, j1 = max(int(H / 2 - (y1 - cy) * f), 0), min(int(H / 2 - (y0 - cy) * f), H)
    if i1 - i0 < 2 or j1 - j0 < 2: return
    rgb, cov, z = bullet.trace(i1 - i0, j1 - j0, f, cx + (i0 + jx - W / 2) / f, cy - (j0 + jy - H / 2) / f, n, LINE, float(YAW(t)), float(PITCH(t)), 26 * t, *bullet.METAL[S["metal"]])
    win = acc[j0:j1, i0:i1]; ink = win[..., 0] < .5
    sh = Image.fromarray((cov * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(float(.055 * f))); sh = np.asarray(sh, np.float32) / 255
    ox, oy = int(.05 * f), int(.17 * f); mv = np.zeros_like(sh)
    if ox < sh.shape[1] and oy < sh.shape[0]: mv[oy:, ox:] = sh[:sh.shape[0] - oy, :sh.shape[1] - ox]
    win *= (1 - .42 * mv)[..., None]
    a = (cov * ~(ink & (z < 0)))[..., None]; win[:] = win * (1 - a) + rgb * a
    full[:] = acc[p:p + H0, p:p + W0]

def shapes(t):
    out = []
    if t < 3.0:
        for i, L in enumerate(S["L"]):
            g = enter(i, t, L)
            if g is not None: out.append(g)
        return out
    for i, L in enumerate(S["L"]): out += shot(i, t, L)
    if t < 5.6:
        n = float(SHOT(t)); v = float(SHOT(t, 1))
        for k, (dy, a, b) in enumerate([(.0, 1.78, .8), (.12, 1.88, .45), (-.12, 1.84, .6)]):      # drawn speed lines
            ln = b * (.45 + min(v / 30, 1.6)); wob = .02 * math.sin(t * 40 + k * 2); out.append(Polygon([(n - a, LINE + dy + .013), (n - a, LINE + dy - .013), (n - a - ln + wob, LINE + dy)]))
        for L in S["L"]:    # a drawn burst where the bullet goes in
            x0 = L["g"].intersection(box(-9, LINE - .05, 9, LINE + .05)).bounds[0]; s = t - float(np.interp(x0, SHOT(np.linspace(3.05, 5.6, 1500)), np.linspace(3.05, 5.6, 1500)))
            if 0 < s < .13:
                r = np.random.default_rng(int(x0 * 1000) % 9999 + int(s * 24))
                for a in np.linspace(math.radians(115), math.radians(245), 7) + r.normal(0, .08, 7):
                    if abs(a - math.pi) < .25: continue
                    r0, r1 = .30 + s, .30 + s * 2 + r.uniform(.18, .42); q = np.array([math.cos(a), math.sin(a)]); m = np.array([-q[1], q[0]]) * .028
                    out.append(Polygon([(x0, LINE) + q * r0 + m, (x0, LINE) + q * r0 - m, (x0, LINE) + q * r1]))
    return out


S = {}
def setup():
    if "L" not in S: S["L"] = build()

def frame(t, W, H, n, shutter):
    setup(); acc = np.zeros((H, W, 3), np.float32); ss = 2 if W >= 1000 else 3
    for k in range(n):
        ts = min(max(t + ((k + .5) / n - .5) * shutter, 0), T); cx, cy, z = CF(ts); f = W * ss / 9 * z
        knock = [(COME[0] + .36, .07), (3.44, .08)] + [(CLOSE + SHUT, .04)]; j = sum(a * math.exp(-13 * (ts - b)) * math.cos(60 * (ts - b)) for b, a in knock if ts > b); cy += j
        im = Image.new("L", (W * ss, H * ss), 255); d = ImageDraw.Draw(im)
        for g in shapes(ts):
            for p in parts(g):
                q = lambda r: [((x - cx) * f + W * ss / 2, H * ss / 2 - (y - cy) * f) for x, y in r.coords]
                d.polygon(q(p.exterior), fill=0)
                for h in p.interiors: d.polygon(q(h), fill=255)
        pic = np.repeat((np.asarray(im, np.float32) / 255)[..., None], 3, 2)
        pic = pic.reshape(H, ss, W, ss, 3).mean((1, 3))
        if 3.05 < ts < 5.6: solid(pic, ts, cx, cy, f / ss, (k * .7549) % 1 - .5, (k * .5698) % 1 - .5)      # each sample sits at another point inside the pixel
        acc += pic
    return (np.clip(acc / n, 0, 1) ** (1 / 1.6) * 255 + .5).astype(np.uint8)

def job(a): return frame(*a).tobytes()

def yuv(b, W, H):
    """BT.709 levels written directly, so that white stays exactly white."""
    c = np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32) / 255; y = c @ np.array([.2126, .7152, .0722], np.float32)
    h = c.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)); yh = h @ np.array([.2126, .7152, .0722], np.float32)
    return b"".join(np.clip(p + .5, 16, 240).astype(np.uint8).tobytes() for p in (y * 219 + 16, (h[..., 2] - yh) / 1.8556 * 224 + 128, (h[..., 0] - yh) / 1.5748 * 224 + 128))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--still", type=float, nargs="*"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--out"); ap.add_argument("--metal", choices=list(bullet.METAL), default="copper")
    for x in ("samples", "size", "fps"): ap.add_argument("--" + x, type=int)
    o = ap.parse_args(); W = o.size or (540 if o.preview or o.still is not None else 1080); H = W * 16 // 9
    fps = o.fps or (30 if o.preview else 60); n = round(T * fps); samples = o.samples or (8 if o.preview else 10)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"); os.makedirs(out, exist_ok=True); S["metal"] = o.metal; setup()
    with get_context("fork").Pool(os.cpu_count()) as pool:
        if o.still is not None:
            for t, b in zip(o.still, pool.imap(job, [(t, W, H, samples, .4 / 60) for t in o.still])): Image.frombytes("RGB", (W, H), b).save(f"{o.out or out}/still-{t:05.2f}.png")
            return
        path = o.out or f"{out}/talaqa-mix-3d-bullet-{o.metal}-{'preview' if o.preview else 'final'}.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                               "-c:v", "libx264", "-preset", "slow", "-crf", "17" if o.preview else "14", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709",
                               "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", path], stdin=subprocess.PIPE)
        for b in pool.imap(job, [(i / fps, W, H, samples, .4 / fps) for i in range(n)]):
            ff.stdin.write(yuv(b, W, H))
        ff.stdin.close(); ff.wait(); print(path)

if __name__ == "__main__": main()
