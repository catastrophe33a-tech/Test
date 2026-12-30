"""Renders the TALAQA loop. Everything is computed here: no images, no models, no GPU.

  python render.py --still 0 2.5 4 6 --samples 8        stills
  python render.py --preview                            540x960, 30 fps
  python render.py                                      1080x1920, 60 fps
"""
import argparse, math, os, subprocess, sys
from multiprocessing import get_context
import numpy as np
from scipy.interpolate import PchipInterpolator
from numba import njit
import word

T = 9.0             # seconds in one loop
D = 14.0            # reading distance
STEP = 32.0         # distance between one word and the next
LIFT = 0.35         # the word sits a little above the middle, clear of Instagram's buttons
PASS = 3.75         # second at which the camera is in the hole
HIT = 1.35          # second at which the bullet reaches the word
SIZE = 2.6          # length of the big bullet


# ---------- camera ----------
def bump(t, a, b):
    x = np.clip((t - a) / (b - a), 0, 1)
    return (1 - np.cos(2 * np.pi * x)) / (b - a)        # area 1

def camera_table():
    t = np.linspace(0, T, 9001)
    v0 = .28        # slow drift at both ends, so speed also matches at the seam
    into, out = D - v0 * PASS, STEP - D - v0 * (T - PASS)
    v = v0 + into * bump(t, 1.0, 2 * PASS - 1.0) * 1.0 * (t < PASS) * 2 + 0 * t
    v += out * (t >= PASS) * 0
    # approach peaks before the hole, slow motion inside the barrel, then a long glide
    v = v0 + .80 * into * bump(t, .7, 3.7) + 5.2 * bump(t, 2.9, 5.1) + (STEP - v0 * T - .80 * into - 5.2) * bump(t, 3.9, 8.7)
    z = np.concatenate([[0], np.cumsum((v[1:] + v[:-1]) / 2 * np.diff(t))])
    return t, z * STEP / z[-1] - D
CT, CZ = camera_table()

def smooth(x):
    x = min(max(x, 0.), 1.)
    return x * x * x * (x * (6 * x - 15) + 10)

HX, HY = float(word.HOLE[0]), float(word.HOLE[1])

def camera(t):
    """Any time, not only 0..T. The world repeats every loop, moved by (HX, HY + LIFT, STEP)."""
    k = math.floor(t / T); u = t - k * T
    z = float(np.interp(u, CT, CZ))
    s = smooth((u - .4) / 2.3)
    roll = 2 * math.pi * smooth((u - 1.5) / 5.9)
    return HX * s + k * HX, (HY + LIFT) * s + k * (HY + LIFT), z + k * STEP, roll


# ---------- the big bullet ----------
FLY = PchipInterpolator([.55, .80, HIT, 1.75, 2.3, 2.9, 3.75, 4.6, 5.3, 6.3], [-13.5, -8.2, -1.3, 1.6, 3.6, 5.8, 8.6, 13.5, 24, 60])

def big_bullet(u):
    """Place and turn of the bullet at a word's own time, or None when it is not in the air."""
    if not .55 < u < 6.3: return None
    z = float(FLY(u))
    s = min(max((z + 1.3) / 1.5, 0.), 1.); aim = 1 - s * s * (3 - 2 * s)      # comes in from the lower right, then goes straight
    side = max(-(z + 1.3), 0.) / 13.2
    x, y = HX + side * 10.6, HY - side * 3.4
    d = np.array([-10.6 * aim, 3.4 * aim, 13.2]); d /= np.linalg.norm(d)
    a = 9.0 * u
    up = np.array([math.cos(a), math.sin(a), 0.])
    q = word.quat_from_axes(d[None], up[None])[0]
    return x, y, z, q


# ---------- small meshes: x is the long axis, length 1 ----------
def bullet(seg, prof):
    V, N, F = [], [], []
    prof = np.array(prof, float)
    d = np.gradient(prof, axis=0)
    for (x, r), (dx, dr) in zip(prof, d):
        nl = math.hypot(dx, dr) + 1e-9
        for j in range(seg):
            a = 2 * math.pi * j / seg
            V.append((x, r * math.cos(a), r * math.sin(a))); N.append((dr / nl, -dx / nl * math.cos(a), -dx / nl * math.sin(a)))
    N = -np.array(N) if N[seg][1] * V[seg][1] < 0 and False else np.array(N)
    V = np.array(V)
    flip = np.sign((N[:, 1:] * V[:, 1:]).sum(1)); flip[flip == 0] = 1
    N = N * flip[:, None]
    for i in range(len(prof) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            F += [(a, b, a + seg), (b, b + seg, a + seg)]
    c = len(V)
    V = np.vstack([V, [(prof[-1][0], 0, 0)], V[-seg:]]); N = np.vstack([N, [(-1, 0, 0)], [(-1, 0, 0)] * seg])
    F += [(c, c + 1 + j, c + 1 + (j + 1) % seg) for j in range(seg)]
    return V, N, np.array(F)

def splinter(rng):
    n = 5
    a = np.sort(rng.uniform(0, 2 * math.pi, n)); 
    x = rng.uniform(-.15, .15)
    ring = np.stack([x + rng.uniform(-.22, .22, n), .20 * np.cos(a) * rng.uniform(.7, 1.3, n), .11 * np.sin(a) * rng.uniform(.6, 1.3, n)], 1)
    tips = np.array([(.5, rng.uniform(-.08, .08), 0), (-.5, rng.uniform(-.1, .1), 0)])
    V, N, F = [], [], []
    for tip in tips:
        for j in range(n):
            tri = np.array([tip, ring[j], ring[(j + 1) % n]])
            nn = np.cross(tri[1] - tri[0], tri[2] - tri[0]); nn /= np.linalg.norm(nn) + 1e-9
            if nn @ (tri.mean(0) - np.array([x, 0, 0])) < 0: nn = -nn
            F.append((len(V), len(V) + 1, len(V) + 2)); V += list(tri); N += [nn] * 3
    return np.array(V), np.array(N), np.array(F)

def meshes():
    og = lambda k: [(.5 - .52 * (1 - math.cos(math.pi / 2 * i / k)) , .01 + .175 * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)]
    rng = np.random.default_rng(3)
    groove = [(-.16, .185), (-.18, .160), (-.215, .160), (-.235, .185), (-.44, .185), (-.5, .150)]
    ms = [bullet(6, og(2) + [(-.5, .18)]), bullet(28, og(9) + groove)] + [splinter(rng) for _ in range(4)]
    ms.append(bullet(72, [(x, y * .97) for x, y in og(24)] + groove + [(-.515, .135), (-.48, .118), (-.48, .082), (-.50, .070)]))
    vo = np.cumsum([0] + [len(m[0]) for m in ms]); fo = np.cumsum([0] + [len(m[2]) for m in ms])
    return (np.vstack([m[0] for m in ms]).astype(np.float32), np.vstack([m[1] for m in ms]).astype(np.float32),
            np.vstack([m[2] for m in ms]).astype(np.int32), vo.astype(np.int32), fo.astype(np.int32))


# ---------- drawing ----------
@njit(cache=True, fastmath=True)
def qmul(a0, a1, a2, a3, b0, b1, b2, b3):
    return (a3*b0 + a0*b3 + a1*b2 - a2*b1, a3*b1 - a0*b2 + a1*b3 + a2*b0,
            a3*b2 + a0*b1 - a1*b0 + a2*b3, a3*b3 - a0*b0 - a1*b1 - a2*b2)

@njit(cache=True, fastmath=True)
def sstep(a, b, x):
    x = min(max((x - a) / (b - a), 0.), 1.)
    return x * x * (3 - 2 * x)

@njit(cache=True, fastmath=True)
def draw(img, zb, tau, ox, oy, oz, cx, cy, cz, roll, jx, jy, lx, ly, hx, hy, PASS, HIT, D,
         home, quat, length, kind, start, axis, spin, arrive, fly, tun, tunnel, tquat, gloss, delay, plug, blast, V, N, F, vo, fo):
    H, W = zb.shape
    foc = D / 8 * H / 2
    cr, sr = math.cos(roll), math.sin(roll)
    sx = np.empty(4000, np.float32); sy = sx.copy(); sz = sx.copy(); sc = sx.copy()
    for i in range(len(length)):
        p0, p1, p2 = home[i]
        q0, q1, q2, q3 = quat[i]
        ao = 1.0; barrel = 0.0
        # coming together
        a = (arrive[i] - tau) / fly[i]
        if a > 0:
            m = a ** 2.4; m = m / (m + .30)
            tw = m * .9
            ex = start[i, 0] - p0; ey = start[i, 1] - p1; ez = start[i, 2] - p2
            c, s = math.cos(tw), math.sin(tw)
            p0 += m * (ex * c - ey * s); p1 += m * (ex * s + ey * c); p2 += m * ez
            h = spin[i] * a * .5 * (m + .15)
            s = math.sin(h)
            q0, q1, q2, q3 = qmul(axis[i, 0]*s, axis[i, 1]*s, axis[i, 2]*s, math.cos(h), q0, q1, q2, q3)
        else:
            # the shot drags the edge of the hole into a barrel
            hr = math.sqrt((p0 - hx) ** 2 + (p1 - hy) ** 2) + 1e-6
            dt = tau - HIT
            if dt > 0:
                if plug[i]:
                    dt -= max(hr - .6, 0.) * .10            # cracks run outward
                    if dt > 0:
                        m = .75 * (1 - math.exp(-9 * dt)) + .25 * dt
                        p0 += blast[i, 0] * m; p1 += blast[i, 1] * m; p2 += blast[i, 2] * m
                        h = spin[i] * m * 1.6; s = math.sin(h)
                        q0, q1, q2, q3 = qmul(axis[i, 0]*s, axis[i, 1]*s, axis[i, 2]*s, math.cos(h), q0, q1, q2, q3)
                else:
                    # the shock runs through the whole word; the rim of the hole bends out
                    w = (hr - 11 * dt) / .75
                    m = math.exp(-w * w) * math.exp(-1.6 * dt) * sstep(0., .06, dt)
                    lip = math.exp(-max(hr - .6, 0.) / .25) * sstep(0., .12, dt) * (1 if home[i, 2] < .2 else 0)
                    p2 -= .95 * m * (.5 + gloss[i]) + .30 * lip
                    h = .45 * m * (gloss[i] + .2) + .28 * lip; s = math.sin(h)
                    q0, q1, q2, q3 = qmul(-(home[i, 1] - hy) / hr * s, (home[i, 0] - hx) / hr * s, 0., math.cos(h), q0, q1, q2, q3)
            g = sstep(1.55 + delay[i], PASS - .85 + delay[i], tau)
            if g > 0:
                if plug[i]: pass
                elif tun[i]:
                    barrel = g
                    # move round the hole, never across it
                    ax = p0 - hx; ay = p1 - hy; bx = tunnel[i, 0] - hx; by = tunnel[i, 1] - hy; tz = tunnel[i, 2]
                    ra = math.sqrt(ax*ax + ay*ay); rb = math.sqrt(bx*bx + by*by); th = math.atan2(ay, ax)
                    dt = math.atan2(by, bx) - th - .42 * tz
                    dt -= 2 * math.pi * round(dt / (2 * math.pi))
                    th += g * (dt + .42 * tz); ra += g * (rb - ra)
                    p0 = hx + ra * math.cos(th); p1 = hy + ra * math.sin(th); p2 += g * (tz - p2)
                    d = q0*tquat[i, 0] + q1*tquat[i, 1] + q2*tquat[i, 2] + q3*tquat[i, 3]
                    sg = 1. if d > 0 else -1.
                    q0 += g * (sg*tquat[i, 0] - q0); q1 += g * (sg*tquat[i, 1] - q1); q2 += g * (sg*tquat[i, 2] - q2); q3 += g * (sg*tquat[i, 3] - q3)
                    l = 1 / math.sqrt(q0*q0 + q1*q1 + q2*q2 + q3*q3); q0 *= l; q1 *= l; q2 *= l; q3 *= l
                else:
                    rx = p0 - hx; ry = p1 - hy; r = math.sqrt(rx*rx + ry*ry) + 1e-6
                    k = .30 * g * math.exp(-max(r - .6, 0.) / .8) / r
                    p0 += rx * k; p1 += ry * k
            ao = 1 - .75 * sstep(.05, .4, home[i, 2]) * (1 - g * tun[i])
        x = p0 + ox - cx; y = p1 + oy - cy; z = p2 + oz - cz
        L = length[i] * sstep(-8.9, -6.8, tau)     # the next word is not in the air yet at the seam
        if plug[i]: L *= 1 - sstep(4.3, 6., tau)     # knocked-out pieces are gone before the next word stands
        if z < .22 or z > 46: continue
        # screen position, with a lens shift for depth of field
        k = foc / z
        X = cr * x + sr * y; Y = -sr * x + cr * y
        u = W * .5 + jx + k * X; v = H * .5 + jy - k * Y
        rp = L * k * .6 + 2
        if u < -rp or u > W + rp or v < -rp or v > H + rp: continue
        px = L * k
        if px < .15: continue
        fog = sstep(17., 43., z)
        if fog > .996: continue
        kd = kind[i]
        mesh = (1 if px > H / 22 else 0) if kd == 0 else 1 + kd
        r00 = 1-2*(q1*q1+q2*q2); r01 = 2*(q0*q1-q2*q3); r02 = 2*(q0*q2+q1*q3)
        r10 = 2*(q0*q1+q2*q3); r11 = 1-2*(q0*q0+q2*q2); r12 = 2*(q1*q2-q0*q3)
        r20 = 2*(q0*q2-q1*q3); r21 = 2*(q1*q2+q0*q3); r22 = 1-2*(q0*q0+q1*q1)
        dl = 1 / math.sqrt(x*x + y*y + z*z)
        ex = x*dl; ey = y*dl; ez = z*dl
        a0 = vo[mesh]; nv = vo[mesh + 1] - a0
        near = False
        # pieces very close to the lens thin out instead of popping
        for j in range(nv):
            v0 = V[a0+j, 0]*L; v1 = V[a0+j, 1]*L; v2 = V[a0+j, 2]*L
            wx = x + r00*v0 + r01*v1 + r02*v2; wy = y + r10*v0 + r11*v1 + r12*v2; wz = z + r20*v0 + r21*v1 + r22*v2
            if wz < .08: near = True; break
            n0 = N[a0+j, 0]; n1 = N[a0+j, 1]; n2 = N[a0+j, 2]
            nx = r00*n0 + r01*n1 + r02*n2; ny = r10*n0 + r11*n1 + r12*n2; nz = r20*n0 + r21*n1 + r22*n2
            dn = nx*ex + ny*ey + nz*ez
            if dn > 0: nx = -nx; ny = -ny; nz = -nz; dn = -dn
            # black lacquer: reflects one big window, one strip and a pale floor
            fx = ex - 2*dn*nx; fy = ey - 2*dn*ny; fz = ez - 2*dn*nz
            key = sstep(.86, .97, -.42*fx + .62*fy - .66*fz)
            strip = sstep(.93, .985, .80*fx - .10*fy - .59*fz)
            fres = (1 + dn) ** 4
            c = .0015 + ao * gloss[i]**2 * (.42*key + .16*strip + .012*max(ny, 0.)) + ao * .035 * fres
            # inside the barrel the light comes from the far end
            c += barrel * gloss[i] * (.15 * sstep(.72, .99, fz) * (1 + dn) + .04 * dn * dn * dn * dn)
            if kd == 5:         # polished steel, with the marks that show the spin
                c = .006 + .75*key + .45*strip + .10*(.5 + .5*fy)**3 + .30*fres
                o = N[a0+j, 0]
                if o < -.3: c += .05 + .10 * max(-.2*nx + .85*ny, 0.)
                if j % 12 < 2 and V[a0+j, 0] < .12 and V[a0+j, 0] > -.49: c *= .25
            sc[j] = c + (1 - c) * fog
            iz = 1 / wz
            sx[j] = W*.5 + jx + foc*iz*(cr*wx + sr*wy) + lx * (H * (1/D - min(iz, .45)) * .5)
            sy[j] = H*.5 + jy - foc*iz*(-sr*wx + cr*wy) + ly * (H * (1/D - min(iz, .45)) * .5)
            sz[j] = iz
        if near: continue
        for f in range(fo[mesh], fo[mesh + 1]):
            A = F[f, 0]; B = F[f, 1]; C = F[f, 2]
            xa = sx[A]; ya = sy[A]; xb = sx[B]; yb = sy[B]; xc = sx[C]; yc = sy[C]
            ar = (xb-xa)*(yc-ya) - (xc-xa)*(yb-ya)
            if abs(ar) < 1e-7: continue
            ia = 1 / ar
            x0 = max(int(math.ceil(min(xa, xb, xc) - .5)), 0); x1 = min(int(math.floor(max(xa, xb, xc) - .5)), W - 1)
            y0 = max(int(math.ceil(min(ya, yb, yc) - .5)), 0); y1 = min(int(math.floor(max(ya, yb, yc) - .5)), H - 1)
            for yy in range(y0, y1 + 1):
                for xx in range(x0, x1 + 1):
                    qx = xx + .5; qy = yy + .5
                    w2 = ((xb-xa)*(qy-ya) - (qx-xa)*(yb-ya)) * ia
                    w1 = ((qx-xa)*(yc-ya) - (xc-xa)*(qy-ya)) * ia
                    w0 = 1 - w1 - w2
                    if w0 < 0 or w1 < 0 or w2 < 0: continue
                    zz = w0*sz[A] + w1*sz[B] + w2*sz[C]
                    if zz > zb[yy, xx]:
                        zb[yy, xx] = zz
                        img[yy, xx] = w0*sc[A] + w1*sc[B] + w2*sc[C]


ARGS = "home quat length kind start axis spin arrive fly tun tunnel tquat gloss delay plug blast".split()
S = {}

def setup():
    if not S:
        w = word.build(); S["w"] = [w[a] for a in ARGS]; S["m"] = meshes()
        one = {a: v[:1].copy() for a, v in w.items()}
        one["home"][:] = 0; one["length"][:] = SIZE; one["kind"][:] = 5; one["arrive"][:] = -1e6; one["gloss"][:] = 1; one["tun"][:] = 0; one["plug"][:] = 0
        S["one"] = one

def halton(i, b):
    f, r = 1., 0.
    while i: f /= b; r += f * (i % b); i //= b
    return r

def frame(t, W, H, samples, shutter):
    """Average of several quick renders: smooth edges, motion blur and a little lens blur together."""
    setup()
    acc = np.zeros((H, W), np.float32)
    for s in range(samples):
        jx, jy = halton(s + 1, 2) - .5, halton(s + 1, 3) - .5
        a, r = 2 * math.pi * halton(s + 1, 5), math.sqrt(halton(s + 1, 7)) * .016
        ts = t + ((s + .5) / samples - .5) * shutter
        cx, cy, cz, roll = camera(ts)
        e = ts % T - HIT
        if e > 0:           # a short knock on the camera
            e = math.exp(-7 * e) * min(e / .03, 1) * .16
            cx += e * math.sin(ts * 71); cy += e * math.sin(ts * 83 + 1); roll += .12 * e * math.sin(ts * 57)
        img = np.ones((H, W), np.float32); zb = np.zeros((H, W), np.float32)
        for k in range(-1, 4):
            draw(img, zb, ts - k * T, k * HX, k * (HY + LIFT) + LIFT, k * STEP, cx, cy, cz, roll, jx, jy,
                 r * math.cos(a), r * math.sin(a), HX, HY, PASS, HIT, D, *S["w"], *S["m"])
            b = big_bullet(ts - k * T)
            if b:
                S["one"]["quat"][0] = b[3]
                draw(img, zb, -1., k * HX + b[0], k * (HY + LIFT) + LIFT + b[1], k * STEP + b[2], cx, cy, cz, roll, jx, jy,
                     r * math.cos(a), r * math.sin(a), HX, HY, PASS, HIT, D, *[S["one"][x] for x in ARGS], *S["m"])
        acc += img
    acc /= samples
    return (np.clip(acc, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)

def job(a): return frame(*a).tobytes()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--still", type=float, nargs="*"); ap.add_argument("--preview", action="store_true")
    ap.add_argument("--samples", type=int); ap.add_argument("--size", type=int); ap.add_argument("--fps", type=int)
    ap.add_argument("--out")
    o = ap.parse_args()
    W = o.size or (540 if o.preview or o.still is not None else 1080); H = W * 16 // 9
    fps = o.fps or (30 if o.preview else 60); n = round(T * fps)
    samples = o.samples or (6 if o.preview else 16)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"); os.makedirs(out, exist_ok=True)
    frame(0, 54, 96, 1, 0)      # compile once before the workers start
    with get_context("fork").Pool(os.cpu_count()) as pool:
        if o.still is not None:
            from PIL import Image
            for t, b in zip(o.still, pool.imap(job, [(t, W, H, samples, .5 / 60) for t in o.still])):
                Image.frombytes("L", (W, H), b).save(f"{out}/still-{t:05.2f}.png")
            return
        path = o.out or f"{out}/talaqa-loop-{'preview' if o.preview else 'final'}.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-s", f"{W}x{H}",
                               "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "20" if o.preview else "16",
                               "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                               "-movflags", "+faststart", path], stdin=subprocess.PIPE)
        for i, b in enumerate(pool.imap(job, [(i / fps, W, H, samples, .5 / fps) for i in range(n)], chunksize=1)):
            # straight to video levels, so white stays pure white
            y = np.frombuffer(b, np.uint8) * (219 / 255) + 16.5
            ff.stdin.write(y.astype(np.uint8).tobytes() + b"\x80" * (W * H // 2))
            if i % fps == 0: print(f"{i}/{n}", flush=True)
        ff.stdin.close(); ff.wait(); print(path)

if __name__ == "__main__":
    main()
