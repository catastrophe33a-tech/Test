"""The one solid thing in the film: a spinning metal bullet, ray traced in code."""
import math
import numpy as np
from numba import njit

LEN, R = 1.62, .235
METAL = {"copper": (1.0, .47, .20), "steel": (.80, .84, .90)}


@njit(cache=True)
def radius(s):
    """Radius at distance s behind the point."""
    if s < 0 or s > LEN: return -1.
    if s < .82:
        u = 1 - s / .82; r = R * (1 - u ** 2.15) ** .80         # pointed nose
        return max(r, 0.)
    r = R
    if 1.02 < s < 1.09: r = R - .020 * math.sin((s - 1.02) / .07 * math.pi)       # pressed ring
    if s > LEN - .26: r = R - .055 * (s - LEN + .26) / .26      # tapered tail
    if s > LEN - .03: r -= .03 * ((s - LEN + .03) / .03) ** 2
    return r

@njit(cache=True)
def smooth(a, b, x):
    u = min(max((x - a) / (b - a), 0.), 1.); return u * u * (3 - 2 * u)

@njit(cache=True)
def studio(x, y, z):
    """Light seen in direction x, y, z: a black room with a big lamp above, a thin strip below and one in front."""
    v = .035 + .10 * smooth(-.2, 1, y)
    v += 1.9 * smooth(.42, .52, y) * (1 - smooth(.86, .95, y))
    v += .75 * smooth(-.62, -.55, y) * (1 - smooth(-.44, -.37, y))
    v += .55 * smooth(.80, .97, z) * smooth(-.15, .25, y)
    return v

@njit(cache=True, fastmath=True)
def trace(W, H, f, x0, y0, nose, line, yaw, pitch, spin, cr, cg, cb):
    """RGB, cover and height above the paper for a W x H window; f pixels to a unit, x0/y0 its top left corner."""
    rgb = np.zeros((H, W, 3), np.float32); cov = np.zeros((H, W), np.float32); hz = np.zeros((H, W), np.float32)
    # axis from tail to point; positive yaw brings the point to the viewer
    ax, ay, az = math.cos(yaw) * math.cos(pitch), math.sin(pitch), math.sin(yaw) * math.cos(pitch)
    n = math.hypot(ax, ay); ux, uy, uz = -ay / n, ax / n, 0.
    wx, wy, wz = ay * uz - az * uy, az * ux - ax * uz, ax * uy - ay * ux
    mid = LEN * .5; px, py, pz = nose, line, az * mid; D = 5.; cx = nose - mid * ax
    for j in range(H):
        for i in range(W):
            X = x0 + (i + .5) / f; Y = y0 - (j + .5) / f
            if abs((X - cx) * uy - (Y - line) * ux) > R * 1.35 and abs(az) < .95 and abs(uy * (Y - line) + ux * (X - cx)) > R * 1.35: continue      # far from the bullet
            dx, dy, dz = (X - cx) / D, (Y - line) / D, -1.; m = math.sqrt(dx * dx + dy * dy + 1); dx /= m; dy /= m; dz /= m
            t = D - 1.15; prev = 1.; hit = False; st = .035
            for k in range(66):
                qx, qy, qz = cx + dx * t - px, line + dy * t - py, D + dz * t - pz
                s = -(qx * ax + qy * ay + qz * az); a = qx * ux + qy * uy + qz * uz; b = qx * wx + qy * wy + qz * wz
                r = radius(s); g = math.sqrt(a * a + b * b) - r if r >= 0 else 1.
                if g < 0: hit = True; break
                t += st
            if not hit: continue
            lo, hi = t - st, t
            for k in range(9):
                t = (lo + hi) / 2; qx, qy, qz = cx + dx * t - px, line + dy * t - py, D + dz * t - pz
                s = -(qx * ax + qy * ay + qz * az); a = qx * ux + qy * uy + qz * uz; b = qx * wx + qy * wy + qz * wz; r = radius(s)
                if r >= 0 and a * a + b * b < r * r: hi = t
                else: lo = t
            rr = math.sqrt(a * a + b * b) + 1e-6; base = s > LEN - .012 and rr < radius(LEN - .012) - .004
            if base: nx, ny, nz = -ax, -ay, -az; groove = 0.
            else:
                sl = (radius(min(s + .004, LEN)) - radius(max(s - .004, 0.))) / .008
                th = math.atan2(b, a) + spin; groove = 0.
                if .86 < s < LEN - .27:         # slanted cuts from the barrel: they show the spin
                    q = (th - s * 1.5) / (2 * math.pi) * 6; q = q - math.floor(q); groove = smooth(.0, .05, q) * (1 - smooth(.22, .27, q)) * smooth(.86, .90, s) * (1 - smooth(LEN - .31, LEN - .27, s))
                ca, cb2 = a / rr, b / rr
                nx, ny, nz = ca * ux + cb2 * wx + sl * ax, ca * uy + cb2 * wy + sl * ay, ca * uz + cb2 * wz + sl * az
                m = math.sqrt(nx * nx + ny * ny + nz * nz); nx /= m; ny /= m; nz /= m
            d = dx * nx + dy * ny + dz * nz; rx, ry, rz = dx - 2 * d * nx, dy - 2 * d * ny, dz - 2 * d * nz
            v = studio(rx, ry, rz); face = min(max(-d, 0.), 1.)
            body = .13 + .30 * max(.35 * nx + .75 * ny + .55 * nz, 0.)
            e = (v * .78 + body) * (.30 + .70 * smooth(0., .45, face)) * (1 - .62 * groove)
            if 1.02 < s < 1.09: e *= .55
            if base: e *= .5
            hot = max(e - .95, 0.) * .85                       # brightest light goes white
            rgb[j, i, 0] = 1 - math.exp(-1.55 * (e * cr + hot)); rgb[j, i, 1] = 1 - math.exp(-1.55 * (e * cg + hot)); rgb[j, i, 2] = 1 - math.exp(-1.55 * (e * cb + hot))
            cov[j, i] = 1; hz[j, i] = D + dz * t
    return rgb, cov, hz
