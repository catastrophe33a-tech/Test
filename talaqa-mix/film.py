"""The mixed TALAQA logo: letters come in one by one, a bullet breaks them from the T on, and the parts fit together again.

  python film.py --still 1 4 7      python film.py --preview      python film.py
"""
import argparse, math, os, subprocess
from multiprocessing import get_context
import numpy as np
import mapbox_earcut
from numba import njit
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
from shapely import affinity
from shapely.geometry import MultiPoint, box
from shapely.ops import voronoi_diagram
import logo

T = 9.0
K = 1.53            # letter height; the frame is 9 wide and 16 high at distance 14
DEPTH = .30
COME = [-.30, .34, .74, 1.12, 1.50, 1.92]; TAKE = .46       # each letter's way in
LINE = .02          # height of the shot
SHOT = PchipInterpolator([3.30, 3.52, 3.62, 5.15, 5.30, 5.55], [-11, -5.2, -4.3, 4.6, 6.6, 16])     # place of the bullet's nose
BACK = [6.15 + .15 * i for i in range(6)]; HOME = .50       # each letter's parts start back, and how long they take
FLAT = 7.75         # when the finished logo loses its thickness
CAM = np.array([    # t, target x y, distance, yaw, pitch, roll
    [0.00, -3.3, .15, 4.4,  .10, .00, .00], [.30, -3.25, .05, 4.2, .06, .00, .00], [.80, -1.8, 0, 4.3, .04, .00, .00],
    [1.20, -.6, 0, 4.3, .00, .00, .00], [1.58, .5, 0, 4.3, -.04, .00, .00], [1.96, 2.0, 0, 4.4, -.06, .00, .00],
    [2.34, 3.1, .00, 4.7, -.04, .00, .00], [2.95, 0, 0, 14.0, .00, .00, .00], [3.30, 0, 0, 13.8, .00, .00, .00],
    [3.62, -2.7, .05, 5.6, .50, .07, .05], [4.40, .0, .00, 5.2, .22, .04, .05], [5.10, 2.3, .00, 5.8, -.25, -.03, .02],
    [5.75, .2, .00, 13.6, -.22, .00, .00], [6.40, 0, 0, 14.2, .10, .00, .00], [7.50, 0, 0, 13.9, .00, .00, .00], [9.00, 0, 0, 13.3, .00, .00, .00]])
CF = PchipInterpolator(CAM[:, 0], CAM[:, 1:])

def camera(t):
    x, y, dist, yaw, pitch, roll = CF(t)
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    f = np.array([sy*cp, sp, cy*cp]); r = np.array([cy, 0, -sy]); u = np.cross(f, r); r, u = cr*r + sr*u, cr*u - sr*r
    knock = [(a + TAKE * .8, .05) for a in COME] + [(3.62, .12)] + [(b + HOME, .05) for b in BACK]
    k = sum(a * math.exp(-14 * (t - s)) * min((t - s) / .02, 1) for s, a in knock if t > s)
    return np.array([x, y, DEPTH / 2]) - f * dist + r * k * math.sin(t * 91) + u * k * math.sin(t * 77 + 1), np.stack([r, u, f])


# ---------- solid parts ----------
def solid(poly, outline):
    """A flat shape given thickness. Returns corners, triangles and a mark: 0 face, 1 letter side, 2 broken side."""
    V, F, C = [], [], []
    rings = [np.array(poly.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in poly.interiors]
    flat = np.concatenate(rings); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    tri = mapbox_earcut.triangulate_float64(flat, ends).reshape(-1, 3); n = len(flat)
    for z in (0., DEPTH):
        b = len(V); V += [(x, y, z) for x, y in flat]; F += (tri + b).tolist(); C += [0] * len(tri)
    from shapely.geometry import Point
    for r in rings:
        for a, b in zip(r, np.roll(r, -1, 0)):
            m = 1 if outline.distance(Point((a + b) / 2)) < 1e-4 else 2
            i = len(V); V += [(*a, 0), (*b, 0), (*b, DEPTH), (*a, DEPTH)]; F += [(i, i+1, i+2), (i, i+2, i+3)]; C += [m, m]
    return np.array(V, float), np.array(F, np.int32), np.array(C, np.int32)

def lathe(seg=64):
    og = [(.5 - .56 * (1 - math.cos(math.pi / 2 * i / 22)), .004 + .175 * math.sin(math.pi / 2 * i / 22)) for i in range(23)]
    prof = np.array(og + [(-.16, .179), (-.18, .155), (-.215, .155), (-.235, .179), (-.45, .179), (-.5, .150), (-.48, .10), (-.48, .001)])
    a = np.arange(seg) * 2 * math.pi / seg
    V = np.concatenate([np.stack([np.full(seg, x), r*np.cos(a), r*np.sin(a)], 1) for x, r in prof]); F, C = [], []
    for i in range(len(prof) - 1):
        for j in range(seg):
            p, q = i*seg + j, i*seg + (j+1) % seg; F += [(p, q, p+seg), (q, q+seg, p+seg)]
            C += [4 if j % 16 < 2 and -.45 < prof[i][0] < .1 else 3] * 2
    return V, np.array(F, np.int32), np.array(C, np.int32)

def build():
    rng = np.random.default_rng(5); parts = []; G = [affinity.scale(g, K, K, origin=(0, 0)) for g in logo.letters()]
    for li, g in enumerate(G):
        x0, y0, x1, y1 = g.bounds
        while True:         # few, large pieces; smaller ones only where the bullet goes through
            pts = np.concatenate([np.stack([rng.uniform(x0, x1, 2), LINE + rng.normal(0, .12, 2)], 1), np.stack([rng.uniform(x0, x1, 5), rng.uniform(y0, y1, 5)], 1)])
            if cKDTree(pts).query(pts, 2)[0][:, 1].min() > .34: break
        cells = voronoi_diagram(MultiPoint(pts), envelope=box(x0 - 1, y0 - 1, x1 + 1, y1 + 1))
        for c in cells.geoms:
            q = g.intersection(c)
            for p in getattr(q, "geoms", [q]):
                if p.geom_type != "Polygon" or p.area < 1e-5: continue
                V, F, C = solid(p, g.boundary); c0 = np.array([p.centroid.x, p.centroid.y, DEPTH / 2])
                parts.append(dict(letter=li, c=c0, V=V - c0, F=F, C=C, area=p.area))
    n = len(parts); c = np.array([p["c"] for p in parts]); small = 1 / (1 + np.array([p["area"] for p in parts]) * 4)
    tt = np.linspace(3.3, 5.55, 4000); dy = c[:, 1] - LINE
    hit = np.interp(c[:, 0], SHOT(tt), tt) + np.abs(dy) * .10
    side = np.sign(dy + rng.normal(0, .05, n))
    vel = np.stack([rng.normal(.5, .55, n), side * (rng.uniform(.8, 3.6, n) + np.abs(dy) * 1.3), rng.normal(0, .8, n)], 1)
    ax = rng.normal(0, 1, (n, 3)); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    return dict(parts=parts, G=G, c=c, hit=hit, vel=vel, turn=ax * (rng.uniform(.6, 1.9, n) * (.6 + small))[:, None],
                back=np.array([BACK[p["letter"]] for p in parts]) + rng.uniform(0, .10, n), bullet=lathe())

def ease(u): u = min(max(u, 0), 1); return 1 - (1 - u) ** 3

def settle(u, f=11, d=5): return math.exp(-d * u) * math.sin(f * u) if u > 0 else 0

def arrive(i, t, g):
    """How each letter comes in, by its own shape: (turn, pivot, move), or None while it is away."""
    u = (t - COME[i]) / TAKE; x0, y0, x1, y1 = g.bounds; w = max(u, 0); e = ease(w); z = DEPTH / 2
    if u < 0: return None
    late = (t - COME[i] - TAKE)
    if i == 0:              # T, heavy: falls and thuds
        y = 6 * (1 - w * w / .64) if w < .8 else .16 * abs(math.sin((w - .8) * 9)) * math.exp(-(w - .8) * 4)
        return Rot.identity(), (0, 0, 0), (0, y, 0)
    if i == 1:              # striped A: slides in, leans back as it brakes
        return Rot.from_euler("z", -.42 * (1 - e) + .10 * settle(late)), (x1, y0, z), (6 * (1 - e), 0, 0)
    if i == 2:              # L: stands up on its foot
        a = math.pi / 2 * (1 - min(w, 1) ** 2) if w < 1 else -.16 * settle(late, 14)
        return Rot.from_euler("x", a), (0, y0, DEPTH), (0, 0, 0)
    if i == 3:              # round a: rolls in
        d = 5 * (1 - e); return Rot.from_euler("z", -d / (K / 2) + .08 * settle(late)), ((x0 + x1) / 2, 0, z), (d, 0, 0)
    if i == 4:              # Q: spins like a coin
        s = ease(w * .8); return Rot.from_euler("y", 3 * math.pi * 2 * (1 - s)), ((x0 + x1) / 2, 0, z), (0, 0, 9 * (1 - ease(w * 1.2)))
    return Rot.from_euler("z", .10 * settle(late)), (x0, y0, z), (0, -6 * (1 - e) + .10 * settle(late), 0)     # last a: jumps up

def pose(d, t):
    out = []; ent = [arrive(i, t, g) for i, g in enumerate(d["G"])] if t < 3.2 else None
    for i, p in enumerate(d["parts"]):
        c = d["c"][i]; R = Rot.identity(); pos = c
        if ent:
            a = ent[p["letter"]]
            if a is None: continue
            R, piv, mv = a; pos = R.apply(c - piv) + piv + mv
        elif t > d["hit"][i]:
            stop = d["back"][i]; f = lambda s: .62 * (1 - math.exp(-5 * s)) + .26 * s
            m = f(min(t, stop) - d["hit"][i]); g = 0
            if t > stop:
                u = min((t - stop) / HOME, 1); g = u * u * (2.6 * u - 1.6) if u < 1 else 1        # draws back first, then snaps home
                g = max(g, -.12)
            q = 1 - g; pos = c + d["vel"][i] * m * q; R = Rot.from_rotvec(d["turn"][i] * m * q)
            if g == 1: pos = c + np.array([0, 0, -.12 * settle(t - stop - HOME, 22, 9)])
        V = p["V"]
        if t > FLAT:        # thickness goes away, and the exact flat logo stays
            q = 1 - .99 * ease((t - FLAT) / .45); V = V * [1, 1, q]; pos = pos + np.array([0, 0, (q - 1) * DEPTH / 2])
        out.append((V, p["F"], p["C"], R.as_matrix(), pos))
    if 3.30 < t < 5.55:
        V, F, C = d["bullet"]; n = float(SHOT(t))
        out.append((V * 1.30, F, C, Rot.from_euler("x", 11 * t).as_matrix(), np.array([n - .65, LINE, DEPTH / 2])))
    return out


@njit(cache=True, fastmath=True)
def ss(a, b, x):
    x = min(max((x - a) / (b - a), 0.), 1.); return x * x * (3 - 2 * x)

@njit(cache=True, fastmath=True)
def draw(img, zb, V, F, C, cp, M, jx, jy):
    """V is already in the world. Flat black faces, grey broken sides."""
    H, W = zb.shape; foc = 1.75 * H / 2; n = len(V); X = np.empty(n); Y = np.empty(n); Z = np.empty(n)
    for i in range(n):
        x = V[i, 0]-cp[0]; y = V[i, 1]-cp[1]; z = V[i, 2]-cp[2]
        a = M[0, 0]*x + M[0, 1]*y + M[0, 2]*z; b = M[1, 0]*x + M[1, 1]*y + M[1, 2]*z; c = M[2, 0]*x + M[2, 1]*y + M[2, 2]*z
        Z[i] = 1/c if c > .15 else -1.; X[i] = W*.5 + jx + foc*a*Z[i]; Y[i] = H*.5 + jy - foc*b*Z[i]
    for f in range(len(F)):
        A = F[f, 0]; B = F[f, 1]; D = F[f, 2]
        if Z[A] < 0 or Z[B] < 0 or Z[D] < 0: continue
        ax = V[B]-V[A]; bx = V[D]-V[A]
        nx = ax[1]*bx[2]-ax[2]*bx[1]; ny = ax[2]*bx[0]-ax[0]*bx[2]; nz = ax[0]*bx[1]-ax[1]*bx[0]
        l = math.sqrt(nx*nx+ny*ny+nz*nz)
        if l < 1e-14: continue
        nx /= l; ny /= l; nz /= l
        e = V[A]-cp; l = math.sqrt(e[0]**2+e[1]**2+e[2]**2); ex = e[0]/l; ey = e[1]/l; ez = e[2]/l
        dn = nx*ex+ny*ey+nz*ez
        if dn > 0: nx = -nx; ny = -ny; nz = -nz; dn = -dn
        rx = ex-2*dn*nx; ry = ey-2*dn*ny; rz = ez-2*dn*nz
        key = ss(.70, .98, -.45*rx + .70*ry - .55*rz); m = C[f]
        if m == 0:          # one even tone over a whole face
            if nx*M[2, 0]+ny*M[2, 1]+nz*M[2, 2] > 0: nx = -nx; ny = -ny; nz = -nz
            dn = nx*M[2, 0]+ny*M[2, 1]+nz*M[2, 2]
            s = .10 * ss(.70, .98, -.45*(M[2, 0]-2*dn*nx) + .70*(M[2, 1]-2*dn*ny) - .55*(M[2, 2]-2*dn*nz))
        elif m == 1: s = .012 + .05 * max(ny, 0.) + .10 * key
        elif m == 2: s = .035 + .11 * max(-.35*nx + .75*ny - .55*nz, 0.) + .10 * key
        else:
            s = .010 + .75 * ss(.84, .97, -.42*rx + .62*ry - .66*rz) + .40 * ss(.9, .98, .75*rx - .15*ry - .64*rz) + .10*(.5+.5*ry)**3 + .3*(1+dn)**4
            if m == 4: s *= .25
        s = min(s, 1.)
        xa = X[A]; ya = Y[A]; xb = X[B]; yb = Y[B]; xc = X[D]; yc = Y[D]; ar = (xb-xa)*(yc-ya)-(xc-xa)*(yb-ya)
        if abs(ar) < 1e-9: continue
        ia = 1/ar
        x0 = max(int(math.ceil(min(xa, xb, xc)-.5)), 0); x1 = min(int(math.floor(max(xa, xb, xc)-.5)), W-1)
        y0 = max(int(math.ceil(min(ya, yb, yc)-.5)), 0); y1 = min(int(math.floor(max(ya, yb, yc)-.5)), H-1)
        for yy in range(y0, y1+1):
            for xx in range(x0, x1+1):
                qx = xx+.5; qy = yy+.5
                w2 = ((xb-xa)*(qy-ya)-(qx-xa)*(yb-ya))*ia; w1 = ((qx-xa)*(yc-ya)-(xc-xa)*(qy-ya))*ia; w0 = 1-w1-w2
                if w0 < -1e-7 or w1 < -1e-7 or w2 < -1e-7: continue
                zz = w0*Z[A]+w1*Z[B]+w2*Z[D]
                # where two parts meet, the face wins over the hidden side
                if zz > zb[yy, xx] + (1e-6 if m else -1e-7): zb[yy, xx] = zz; img[yy, xx] = s


S = {}
def setup():
    if not S: S.update(build())

def halton(i, b):
    f, r = 1., 0.
    while i: f /= b; r += f * (i % b); i //= b
    return r

def frame(t, W, H, n, shutter):
    setup(); acc = np.zeros((H, W), np.float32)
    for s in range(n):
        ts = min(max(t + ((s + .5) / n - .5) * shutter, 0), T); cp, M = camera(ts); M = np.ascontiguousarray(M)
        img = np.ones((H, W), np.float32); zb = np.zeros((H, W)); jx, jy = halton(s+1, 2)-.5, halton(s+1, 3)-.5
        for V, F, C, R, pos in pose(S, ts): draw(img, zb, V @ R.T + pos, F, C, cp, M, jx, jy)
        acc += img
    return (np.clip(acc / n, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)

def job(a): return frame(*a).tobytes()

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--still", type=float, nargs="*"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--out")
    for x in ("samples", "size", "fps"): ap.add_argument("--" + x, type=int)
    o = ap.parse_args(); W = o.size or (540 if o.preview or o.still is not None else 1080); H = W * 16 // 9
    fps = o.fps or (30 if o.preview else 60); n = round(T * fps); samples = o.samples or (12 if o.preview else 24)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"); os.makedirs(out, exist_ok=True)
    frame(4, 54, 96, 1, 0); print(len(S["parts"]), "parts", flush=True)
    with get_context("fork").Pool(os.cpu_count()) as pool:
        if o.still is not None:
            for t, b in zip(o.still, pool.imap(job, [(t, W, H, samples, .5 / 60) for t in o.still])): Image.frombytes("L", (W, H), b).save(f"{o.out or out}/still-{t:05.2f}.png")
            return
        path = o.out or f"{out}/talaqa-mix-{'preview' if o.preview else 'final'}.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                               "-c:v", "libx264", "-preset", "slow", "-crf", "17" if o.preview else "14", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709",
                               "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", path], stdin=subprocess.PIPE)
        for b in pool.imap(job, [(i / fps, W, H, samples, .5 / fps) for i in range(n)]):
            ff.stdin.write((np.frombuffer(b, np.uint8) * (219 / 255) + 16.5).astype(np.uint8).tobytes() + b"\x80" * (W * H // 2))
        ff.stdin.close(); ff.wait(); print(path)

if __name__ == "__main__": main()
