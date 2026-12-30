"""TALAQA: letters land, a bullet goes through them from the T, and the splinters become what the account makes.

  python film.py --still 1 2.8 5 7      python film.py --preview      python film.py
"""
import argparse, math, os, subprocess
from multiprocessing import get_context
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator
from PIL import Image, ImageDraw, ImageFont
import shapes

T = 14.5
N = 34000
LAND = [.22 + .20 * i for i in range(6)]        # each letter reaches its place
CENTRE = np.array([0., 0., .35])
U = np.array([.462, -.887, 0.])                 # the shot: from the T, top left, to the last A
SHOT = PchipInterpolator([1.95, 2.15, 2.35, 3.45, 3.62, 3.9], [-19, -9.5, -7.2, 6.4, 10, 24])
# start of the change into shape k, and how long its pieces take to set off
MORPH = [None, (3.72, .55), (5.75, .45), (7.75, .55), (9.75, .40), (11.45, .50)]
FLIGHT = .85
SKETCH = [(0., .75, 1.6), (3.95, 4.7, 5.9), (5.95, 6.6, 7.9), (7.95, 8.7, 9.9), (9.95, 10.5, 11.6), (11.6, 12.2, 12.75)]    # begin, drawn, gone
SIGN = (12.75, 13.35)                           # طلقة written by hand under the word


# ---------- camera: target, distance, yaw, pitch, roll ----------
CAM = np.array([
    # t     x    y     z   dist  yaw   pitch roll
    [0.0,   0,  -.15, .3, 14.6,  .00,  .00, .00],
    [1.7,   0,  -.15, .3, 14.0,  .00,  .00, .00],
    [2.30, -1.7, 3.4, .3,  8.6,  .50,  .12, .10],
    [2.90, -.1,  .2,  .3,  8.2,  .30,  .02, .10],
    [3.45, 1.5, -2.9, .3,  9.2, -.15, -.05, .06],
    [4.05,  .1, -.3,  .3, 14.0, -.45,  .00, .00],
    [4.90,  0,  -.1,  .5, 13.6, -.25,  .00, .00],
    [5.80,  0,   0,   .4, 14.6,  .32,  .02, .00],
    [6.80,  0,  -.4,  .2, 15.9,  .28, -.05, .00],
    [7.80,  0,  -.4,  .2, 16.2, -.16, -.05, .00],
    [8.80,  0,   .1,  .0, 16.6, -.36,  .05, .00],
    [9.80,  0,   .0,  .0, 15.6,  .26,  .04, .00],
    [10.7,  0,  -.2,  .2, 13.4,  .22,  .00, .00],
    [11.5,  0,  -.2,  .2, 13.6, -.20,  .00, .00],
    [12.4,  0,  -.9,  .3, 15.0,  .00,  .00, .00],
    [14.5,  0,  -.9,  .3, 14.6,  .00,  .00, .00]])
CF = PchipInterpolator(CAM[:, 0], CAM[:, 1:])

def camera(t):
    x, y, z, dist, yaw, pitch, roll = CF(min(max(t, 0), T))
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    f = np.array([sy * cp, sp, cy * cp]); r = np.array([cy, 0, -sy]); u = np.cross(f, r)
    r, u = cr * r + sr * u, cr * u - sr * r
    pos = np.array([x, y, z]) - f * dist
    kick = sum(math.exp(-13 * (t - a)) * min((t - a) / .02, 1) * .09 for a in LAND if t > a) + (math.exp(-6 * (t - 2.36)) * .12 if t > 2.36 else 0)
    pos += r * kick * math.sin(t * 91) + u * kick * math.sin(t * 77 + 1)
    return pos, np.stack([r, u, f])


# ---------- meshes: x is the long axis, length 1 ----------
def lathe(seg, prof):
    prof = np.array(prof, float); d = np.gradient(prof, axis=0); V, Nn, F = [], [], []
    for (x, r), (dx, dr) in zip(prof, d):
        l = math.hypot(dx, dr) + 1e-9
        for j in range(seg):
            a = 2 * math.pi * j / seg
            V.append((x, r * math.cos(a), r * math.sin(a))); Nn.append((dr / l, -dx / l * math.cos(a), -dx / l * math.sin(a)))
    V, Nn = np.array(V), np.array(Nn); s = np.sign((Nn[:, 1:] * V[:, 1:]).sum(1)); s[s == 0] = 1; Nn *= s[:, None]
    for i in range(len(prof) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg; F += [(a, b, a + seg), (b, b + seg, a + seg)]
    c = len(V); V = np.vstack([V, [(prof[-1][0], 0, 0)], V[-seg:]]); Nn = np.vstack([Nn, [(-1, 0, 0)] * (seg + 1)])
    F += [(c, c + 1 + j, c + 1 + (j + 1) % seg) for j in range(seg)]
    return V, Nn, np.array(F)

def splinter(rng):
    n = 5; a = np.sort(rng.uniform(0, 2 * math.pi, n)); x = rng.uniform(-.15, .15)
    ring = np.stack([x + rng.uniform(-.22, .22, n), .2 * np.cos(a) * rng.uniform(.7, 1.3, n), .11 * np.sin(a) * rng.uniform(.6, 1.3, n)], 1)
    V, Nn, F = [], [], []
    for tip in np.array([(.5, rng.uniform(-.08, .08), 0), (-.5, rng.uniform(-.1, .1), 0)]):
        for j in range(n):
            t = np.array([tip, ring[j], ring[(j + 1) % n]]); m = np.cross(t[1] - t[0], t[2] - t[0]); m /= np.linalg.norm(m) + 1e-9
            if m @ (t.mean(0) - [x, 0, 0]) < 0: m = -m
            F.append((len(V), len(V) + 1, len(V) + 2)); V += list(t); Nn += [m] * 3
    return np.array(V), np.array(Nn), np.array(F)

def meshes():
    og = lambda k: [(.5 - .52 * (1 - math.cos(math.pi / 2 * i / k)), .01 + .175 * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)]
    gr = [(-.16, .185), (-.18, .160), (-.215, .160), (-.235, .185), (-.44, .185), (-.5, .150)]
    rng = np.random.default_rng(3)
    ms = [lathe(6, og(2) + [(-.5, .18)]), lathe(24, og(8) + gr)] + [splinter(rng) for _ in range(4)]
    ms.append(lathe(72, og(24) + gr + [(-.515, .135), (-.48, .118), (-.48, .082), (-.50, .070)]))
    vo = np.cumsum([0] + [len(m[0]) for m in ms]); fo = np.cumsum([0] + [len(m[2]) for m in ms])
    return (np.vstack([m[0] for m in ms]).astype(np.float32), np.vstack([m[1] for m in ms]).astype(np.float32),
            np.vstack([m[2] for m in ms]).astype(np.int32), vo.astype(np.int32), fo.astype(np.int32))


# ---------- the pieces ----------
def build(seed=11):
    rng = np.random.default_rng(seed)
    P = [shapes.sample(s(), k, N, rng) for k, s in enumerate(shapes.SHAPES)]
    order = lambda a: np.argsort(a[:, 0] + .4 * a[:, 1] + rng.normal(0, 2.2, N))
    P = [a[order(a)] for a in P]; P.append(P[0])     # ends on the same word
    pos = np.stack([a[:, :3] for a in P]); quat = np.stack([a[:, 3:7] for a in P]); size = np.stack([a[:, 7] for a in P])
    ao = np.stack([1 - .7 * np.clip(a[:, 9] / .35, 0, 1) for a in P])
    let = P[0][:, 8].astype(np.int32)
    rel = pos[0] - CENTRE; along = rel @ U; perp = rel - along[:, None] * U; pd = np.linalg.norm(perp, axis=1)
    tt = np.linspace(1.95, 3.9, 4000); hit = np.interp(along, SHOT(tt) + 1.2, tt) + np.maximum(pd - .45, 0) * .085
    out = perp / (pd[:, None] + .05)
    blast = out * rng.uniform(.6, 4.6, (N, 1)) * np.exp(-pd / 5)[:, None] + U * rng.uniform(.2, 4.5, (N, 1)) + rng.normal(0, .55, (N, 3))
    blast[:, 2] += rng.normal(0, 1.6, N) * np.exp(-pd / 2.5)
    # when each piece sets off for each shape: every change has its own direction
    start = np.zeros((6, N)); p = lambda k, i: (pos[k][:, i] - pos[k][:, i].min()) / np.ptp(pos[k][:, i])
    way = [None, 1 - p(1, 1), p(2, 0), p(3, 1), rng.random(N), np.abs(pos[5][:, 1]) / 6]
    for k in range(1, 6): start[k] = MORPH[k][0] + MORPH[k][1] * (.8 * way[k] + .2 * rng.random(N))
    start[1] = np.maximum(start[1], hit + .25)
    curl = rng.normal(0, 1, (6, N, 3)) * np.array([1.2, 1.2, 1.7])
    curl[2] += [0, 0, -2.0]; curl[3] += [0, 3.0, -.5]; curl[4] *= 1.5; curl[5] *= 1.4
    axis = rng.normal(0, 1, (N, 3)); axis /= np.linalg.norm(axis, axis=1, keepdims=True)
    f = lambda v: np.ascontiguousarray(v, np.float32)
    kind = np.where(rng.random(N) < .62, 0, rng.integers(1, 5, N)).astype(np.int32)
    return (f(pos), f(quat), f(size), f(ao), let, f(hit), f(blast), f(start), f(curl), f(axis), f(rng.uniform(1.5, 5, N)), kind, f(rng.uniform(.45, 1, N)),
            f(rng.normal(0, 1, (N, 3))))


@njit(cache=True, fastmath=True)
def qmul(a0, a1, a2, a3, b0, b1, b2, b3):
    return (a3*b0+a0*b3+a1*b2-a2*b1, a3*b1-a0*b2+a1*b3+a2*b0, a3*b2+a0*b1-a1*b0+a2*b3, a3*b3-a0*b0-a1*b1-a2*b2)

@njit(cache=True, fastmath=True)
def ss(a, b, x):
    x = min(max((x - a) / (b - a), 0.), 1.); return x * x * (3 - 2 * x)

@njit(cache=True, fastmath=True)
def alive(k, x, y, z, t):
    """Small life in a finished shape: the cloth waves and the tag swings."""
    if k == 2 and abs(x) < 3.75:
        w = (1 - (x / 3.75) ** 2)
        z += w * (.42 * math.sin(1.5 * x - 5.5 * t) + .16 * math.sin(2.6 * x + 1.7 * y - 8 * t)); y += .05 * w * math.sin(1.5 * x - 5.5 * t + 1)
    elif k == 4:
        a = .10 * math.exp(-.9 * max(t - 10.4, 0.)) * math.sin(4.2 * (t - 10.2)) - .03
        c = math.cos(a); s = math.sin(a); v = y - 9.
        x, y = x * c - v * s, x * s + v * c + 9.
    return x, y, z

@njit(cache=True, fastmath=True)
def pose(t, land, pos, quat, size, ao, let, hit, blast, start, curl, axis, spin, kind, gloss, rnd, oP, oQ, oL, oA):
    for i in range(pos.shape[1]):
        k = 0
        while k < 5 and t > start[k+1, i]: k += 1
        px, py, pz = alive(k, pos[k, i, 0], pos[k, i, 1], pos[k, i, 2], t)
        q0, q1, q2, q3 = quat[k, i]; L = size[k, i]; a = ao[k, i]
        if k <= 1:                      # the shot's own flight, carried on into the first change
            dt = t - hit[i]
            if dt > 0:
                m = .8 * (1 - math.exp(-6 * dt)) + .28 * dt
                bx = pos[0, i, 0] + blast[i, 0] * m; by = pos[0, i, 1] + blast[i, 1] * m; bz = pos[0, i, 2] + blast[i, 2] * m
                h = spin[i] * m * .8; s = math.sin(h)
                b0, b1, b2, b3 = qmul(axis[i, 0]*s, axis[i, 1]*s, axis[i, 2]*s, math.cos(h), quat[0, i, 0], quat[0, i, 1], quat[0, i, 2], quat[0, i, 3])
                if k == 0: px, py, pz, q0, q1, q2, q3 = bx, by, bz, b0, b1, b2, b3; a = 1.
        if k == 0 and t < 2.:           # letters land one after another, thrown from behind the camera
            u = (t - land[let[i]] + .24) / .24
            if u < 0: oL[i] = 0; continue
            if u < 1:
                w = (1 - u) ** 1.4; g = .25 + .75 * w
                pz -= 11 * w; px += w * rnd[i, 0] * .5 + w * px * .25; py += w * rnd[i, 1] * .5; pz += w * rnd[i, 2] * 1.2
            else:
                e = t - land[let[i]]; pz += .30 * math.exp(-9 * e) * math.sin(26 * e) * (1 + .5 * rnd[i, 2])
        if k > 0:
            dur = .50 + .07 * spin[i]
            e = (t - start[k, i]) / dur
            if e < 1:
                w = e * e * e * (e * (6 * e - 15) + 10); arc = math.sin(math.pi * w)
                if k == 1: ax_, ay, az, a0, a1, a2, a3 = bx, by, bz, b0, b1, b2, b3
                else:
                    ax_, ay, az = alive(k-1, pos[k-1, i, 0], pos[k-1, i, 1], pos[k-1, i, 2], t); a0, a1, a2, a3 = quat[k-1, i]
                px = ax_ + w * (px - ax_) + arc * curl[k, i, 0]; py = ay + w * (py - ay) + arc * curl[k, i, 1]; pz = az + w * (pz - az) + arc * curl[k, i, 2]
                sg = 1. if a0*q0 + a1*q1 + a2*q2 + a3*q3 > 0 else -1.
                q0 = sg*a0 + w*(q0 - sg*a0); q1 = sg*a1 + w*(q1 - sg*a1); q2 = sg*a2 + w*(q2 - sg*a2); q3 = sg*a3 + w*(q3 - sg*a3)
                l = 1 / math.sqrt(q0*q0 + q1*q1 + q2*q2 + q3*q3 + 1e-9); q0 *= l; q1 *= l; q2 *= l; q3 *= l
                h = arc * spin[i] * .8; s = math.sin(h)
                q0, q1, q2, q3 = qmul(axis[i, 0]*s, axis[i, 1]*s, axis[i, 2]*s, math.cos(h), q0, q1, q2, q3)
                L = size[k-1, i] + w * (L - size[k-1, i]); a = 1 - (1 - a) * ss(.75, 1., w)
        oP[i, 0] = px; oP[i, 1] = py; oP[i, 2] = pz; oQ[i, 0] = q0; oQ[i, 1] = q1; oQ[i, 2] = q2; oQ[i, 3] = q3; oL[i] = L; oA[i] = a

@njit(cache=True, fastmath=True)
def draw(img, zb, P, Q, Ls, Ao, kind, gloss, cp, M, jx, jy, lx, ly, V, Nn, F, vo, fo):
    H, W = zb.shape; foc = 1.75 * H / 2
    sx = np.empty(4000, np.float32); sy = sx.copy(); sz = sx.copy(); sc = sx.copy()
    for i in range(len(Ls)):
        L = Ls[i]
        if L <= 0: continue
        dx = P[i, 0] - cp[0]; dy = P[i, 1] - cp[1]; dz = P[i, 2] - cp[2]
        x = M[0, 0]*dx + M[0, 1]*dy + M[0, 2]*dz; y = M[1, 0]*dx + M[1, 1]*dy + M[1, 2]*dz; z = M[2, 0]*dx + M[2, 1]*dy + M[2, 2]*dz
        if z < .5: continue
        k = foc / z; u = W*.5 + k*x; v = H*.5 - k*y; rp = L*k*.6 + 3
        if u < -rp or u > W+rp or v < -rp or v > H+rp: continue
        kd = kind[i]; mesh = (1 if L*k > H/22 else 0) if kd == 0 else 1 + kd
        q0, q1, q2, q3 = Q[i]
        a00 = 1-2*(q1*q1+q2*q2); a01 = 2*(q0*q1-q2*q3); a02 = 2*(q0*q2+q1*q3)
        a10 = 2*(q0*q1+q2*q3); a11 = 1-2*(q0*q0+q2*q2); a12 = 2*(q1*q2-q0*q3)
        a20 = 2*(q0*q2-q1*q3); a21 = 2*(q1*q2+q0*q3); a22 = 1-2*(q0*q0+q1*q1)
        r00 = M[0,0]*a00+M[0,1]*a10+M[0,2]*a20; r01 = M[0,0]*a01+M[0,1]*a11+M[0,2]*a21; r02 = M[0,0]*a02+M[0,1]*a12+M[0,2]*a22
        r10 = M[1,0]*a00+M[1,1]*a10+M[1,2]*a20; r11 = M[1,0]*a01+M[1,1]*a11+M[1,2]*a21; r12 = M[1,0]*a02+M[1,1]*a12+M[1,2]*a22
        r20 = M[2,0]*a00+M[2,1]*a10+M[2,2]*a20; r21 = M[2,0]*a01+M[2,1]*a11+M[2,2]*a21; r22 = M[2,0]*a02+M[2,1]*a12+M[2,2]*a22
        d = 1 / math.sqrt(x*x + y*y + z*z); ex = x*d; ey = y*d; ez = z*d; ao = Ao[i]
        o = vo[mesh]; nv = vo[mesh+1] - o; near = False
        for j in range(nv):
            v0 = V[o+j, 0]*L; v1 = V[o+j, 1]*L; v2 = V[o+j, 2]*L
            wx = x + r00*v0 + r01*v1 + r02*v2; wy = y + r10*v0 + r11*v1 + r12*v2; wz = z + r20*v0 + r21*v1 + r22*v2
            if wz < .1: near = True; break
            n0 = Nn[o+j, 0]; n1 = Nn[o+j, 1]; n2 = Nn[o+j, 2]
            nx = r00*n0 + r01*n1 + r02*n2; ny = r10*n0 + r11*n1 + r12*n2; nz = r20*n0 + r21*n1 + r22*n2
            dn = nx*ex + ny*ey + nz*ez
            if dn > 0: nx = -nx; ny = -ny; nz = -nz; dn = -dn
            fx = ex - 2*dn*nx; fy = ey - 2*dn*ny; fz = ez - 2*dn*nz
            key = ss(.86, .97, -.42*fx + .62*fy - .66*fz); strip = ss(.93, .985, .80*fx - .10*fy - .59*fz); fres = (1 + dn) ** 4
            if kd == 5:
                c = .006 + .75*key + .45*strip + .10*(.5 + .5*fy)**3 + .30*fres
                if j % 12 < 2 and V[o+j, 0] < .12 and V[o+j, 0] > -.49: c *= .25
            else: c = .0015 + ao*gloss[i]**2*(.42*key + .16*strip + .012*max(ny, 0.)) + ao*.03*fres
            iz = 1 / wz; b = H * (1/14. - min(iz, .3)) * .5
            sc[j] = min(c, 1.); sx[j] = W*.5 + jx + foc*iz*wx + lx*b; sy[j] = H*.5 + jy - foc*iz*wy + ly*b; sz[j] = iz
        if near: continue
        for f in range(fo[mesh], fo[mesh+1]):
            A = F[f, 0]; B = F[f, 1]; C = F[f, 2]
            xa = sx[A]; ya = sy[A]; xb = sx[B]; yb = sy[B]; xc = sx[C]; yc = sy[C]
            ar = (xb-xa)*(yc-ya) - (xc-xa)*(yb-ya)
            if abs(ar) < 1e-7: continue
            ia = 1 / ar
            x0 = max(int(math.ceil(min(xa, xb, xc)-.5)), 0); x1 = min(int(math.floor(max(xa, xb, xc)-.5)), W-1)
            y0 = max(int(math.ceil(min(ya, yb, yc)-.5)), 0); y1 = min(int(math.floor(max(ya, yb, yc)-.5)), H-1)
            for yy in range(y0, y1+1):
                for xx in range(x0, x1+1):
                    qx = xx + .5; qy = yy + .5
                    w2 = ((xb-xa)*(qy-ya) - (qx-xa)*(yb-ya))*ia; w1 = ((qx-xa)*(yc-ya) - (xc-xa)*(qy-ya))*ia; w0 = 1 - w1 - w2
                    if w0 < 0 or w1 < 0 or w2 < 0: continue
                    zz = w0*sz[A] + w1*sz[B] + w2*sz[C]
                    if zz > zb[yy, xx]: zb[yy, xx] = zz; img[yy, xx] = w0*sc[A] + w1*sc[B] + w2*sc[C]


# ---------- the hand: pencil sketch before each shape, and a signature ----------
def pencil(t, W, H):
    k = W / 540; s = 2
    im = Image.new("L", (W * s, H * s), 0); d = ImageDraw.Draw(im); pos, M = camera(t); boil = int(t * 8)
    for si, (a, b, c) in enumerate(SKETCH):
        if not a <= t < c: continue
        fade = 1 - min(max((t - c + .3) / .3, 0), 1)
        lines = S["lines"][si % 5]
        for li, ln in enumerate(lines):
            for again in range(2):          # a hand goes over a line twice
                r = np.random.default_rng((si, li, again, boil))
                g = min(max((t - a - .25 * li / len(lines) * (b - a) - .1 * again) / (.7 * (b - a)), 0), 1)
                n = int(len(ln) * (1 - (1 - g) ** 1.6))
                if n < 2: continue
                q = ln[:n].copy(); u = np.arange(n) * .13
                for ax in (0, 1): q[:, ax] += .035 * np.sin(u * r.uniform(.6, 1.6) + r.uniform(0, 6)) + .018 * np.sin(u * r.uniform(3, 5) + r.uniform(0, 6)) + r.normal(0, .03)
                for i in range(n):
                    if si in (2, 4): q[i] = alive(si, *map(float, q[i]), t)
                v = (q - pos) @ M.T; z = np.maximum(v[:, 2], .5); f = 1.75 * H / 2
                pts = np.stack([(W / 2 + f * v[:, 0] / z) * s, (H / 2 - f * v[:, 1] / z) * s], 1)
                d.line([tuple(p) for p in pts], fill=int((175 if again == 0 else 105) * fade), width=max(round(1.5 * k * s), 1), joint="curve")
    a = np.asarray(im.resize((W, H), Image.BOX), np.float32) / 255
    a = a * .85
    if t > SIGN[0]:
        g = min((t - SIGN[0]) / (SIGN[1] - SIGN[0]), 1); g = g * g * (3 - 2 * g)
        im = Image.new("L", (W * s, H * s), 0); d = ImageDraw.Draw(im)
        f = ImageFont.truetype(os.path.join(shapes.HERE, "fonts", "ArefRuqaa-Bold.ttf"), int(88 * k * s))
        x, y = W * s * .5, H * s * .852
        d.text((x, y), "طلقة", font=f, fill=255, anchor="mm", direction="rtl", language="ar")
        im = im.rotate(4, center=(x, y), resample=Image.BICUBIC)
        m = np.asarray(im.resize((W, H), Image.BOX), np.float32) / 255
        span = 1 - np.clip((np.arange(W) - W * .30) / (W * .40), 0, 1)       # written from the right
        a = np.maximum(a, m * np.clip((g * 1.1 - span) / .05, 0, 1)[None])
    return a


S = {}
def setup():
    if S: return
    S["d"] = build(); S["m"] = meshes(); S["lines"] = [shapes.outlines(f()) for f in shapes.SHAPES]
    S["o"] = (np.zeros((N, 3), np.float32), np.zeros((N, 4), np.float32), np.zeros(N, np.float32), np.zeros(N, np.float32))

def halton(i, b):
    f, r = 1., 0.
    while i: f /= b; r += f * (i % b); i //= b
    return r

def frame(t, W, H, n, shutter):
    setup(); acc = np.zeros((H, W), np.float32); o = S["o"]; d = S["d"]
    for s in range(n):
        jx, jy = halton(s+1, 2) - .5, halton(s+1, 3) - .5; a, r = 2*math.pi*halton(s+1, 5), math.sqrt(halton(s+1, 7)) * .016
        ts = max(t + ((s + .5) / n - .5) * shutter, 0); pos, M = camera(ts); M = np.ascontiguousarray(M)
        img = np.ones((H, W), np.float32); zb = np.zeros((H, W), np.float32)
        pose(ts, np.array(LAND), *d, *o)
        draw(img, zb, *o, d[11], d[12], pos, M, jx, jy, r*math.cos(a), r*math.sin(a), *S["m"])
        if 1.95 < ts < 3.9:
            p = CENTRE + U * float(SHOT(ts)); w = 10 * ts
            q = shapes.quats(U[None], np.array([[.887 * math.cos(w), .462 * math.cos(w), math.sin(w)]]))
            f = lambda v: np.array(v, np.float32)
            draw(img, zb, f([p]), f(q), f([2.9]), f([1]), np.array([5], np.int32), f([1]), pos, M, jx, jy, r*math.cos(a), r*math.sin(a), *S["m"])
        acc += img
    v = np.clip(acc / n, 0, 1) ** (1 / 2.2)
    return (v * (1 - pencil(t, W, H)) * 255 + .5).astype(np.uint8)

def job(a): return frame(*a).tobytes()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--still", type=float, nargs="*"); ap.add_argument("--preview", action="store_true"); ap.add_argument("--out")
    for x in ("samples", "size", "fps"): ap.add_argument("--" + x, type=int)
    o = ap.parse_args()
    W = o.size or (540 if o.preview or o.still is not None else 1080); H = W * 16 // 9
    fps = o.fps or (30 if o.preview else 60); n = round(T * fps); samples = o.samples or (6 if o.preview else 16)
    out = os.path.join(shapes.HERE, "out"); os.makedirs(out, exist_ok=True)
    frame(2.5, 54, 96, 1, 0)        # compile and place the pieces once, before the workers start
    with get_context("fork").Pool(os.cpu_count()) as pool:
        if o.still is not None:
            for t, b in zip(o.still, pool.imap(job, [(t, W, H, samples, .5 / 60) for t in o.still])):
                Image.frombytes("L", (W, H), b).save(f"{out}/still-{t:05.2f}.png")
            return
        path = o.out or f"{out}/talaqa-shot-{'preview' if o.preview else 'final'}.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-s", f"{W}x{H}",
                               "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "20" if o.preview else "16", "-pix_fmt", "yuv420p",
                               "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", path],
                              stdin=subprocess.PIPE)
        for i, b in enumerate(pool.imap(job, [(i / fps, W, H, samples, .5 / fps) for i in range(n)])):
            y = np.frombuffer(b, np.uint8) * (219 / 255) + 16.5     # straight to video levels, so white stays white
            ff.stdin.write(y.astype(np.uint8).tobytes() + b"\x80" * (W * H // 2))
        ff.stdin.close(); ff.wait(); print(path)

if __name__ == "__main__": main()
