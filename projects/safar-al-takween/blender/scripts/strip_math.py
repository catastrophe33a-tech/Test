"""The strip, the sphere's orientation and the dust, as pure functions of the frame.

ART_DIRECTION.md section 20. numpy only, no bpy, so it runs in Blender's bundled
Python and in plain CPython for the tests. Spec space: Y-up, units r.

Material coordinate
    s in [0, S_total] runs along the strip; s = 0 is the tip, wound first.

Wound path W(s), sphere-local
    A precessing great circle. Wrap parameter t = theta / 2pi in [0, wraps].
    The circle's axis advances by the golden angle per wrap (azimuth) with a slow
    sinusoidal tilt (polar), and the radius grows linearly from layerRadius[0] to
    layerRadius[1]. Smooth everywhere: no corners. S_total is its arc length.
    The axis eases to a stop a quarter-wrap before the last wrap, so the last wrap (the closing seam) lies in
    one plane: once the settle levels it, it is a closed ring seen from above (M3; before, it twisted 0.8 r
    out of any plane and its ends lay 1.9 r apart).

Feed path G(q), world space (the not-yet-wound strip)
    q = 0 is the contact point C on the sphere; q grows away from the sphere.
    - q in [0, lam]: the free span, a cubic Bezier from C (leaving along the contact
      tangent) down to the clay at T(0) (arriving along the tail tangent).
    - q >= lam: the tail, T(q - lam), a centripetal Catmull-Rom through
      world.strip.tailControlPoints at clay_height + 0.004 r (the word's envelope), trimmed so |T| = S_total.
    The contact normal n_C is the tangent point, seen from the spec's feed point F,
    on the sphere's upper-right side: the strip rises off the clay, climbs past F
    and runs onto the right side of the sphere, so the ball's right side moves up
    and its top travels right to left.

Reeling
    L(f) = wind(f2) * S_total, f2 = floor(f/2)*2 (on twos).
    peel(f) = smoothstep over events.peelOff. Before it, the whole strip lies on the
    tail with its tip at T(0). During it the line is drawn forward by lam: the tip
    climbs the free span to C. Then winding starts.
        q(s, f) = s - L + lam * (1 - peel)
        q <= 0 -> wound: P = S + R(f) W(s)
        q > 0  -> P = G(q)

Lift (the 2D <-> 3D shader value)
    s_lift(f) = L + lam * peel is the material at the clay contact.
    lift(s) = 1 - smoothstep(s_lift - 0.6, s_lift, s):
    0 on the clay (drawn), 1 from 0.6 r up the free span onward (body).
    One driver value per frame (s_lift) is enough for the shader.

Orientation R(f)
    While winding, R maps the local frame at W(L) (radial, tangent) onto the world
    contact frame (n_C, t_C): W(L) sits at C and the strip leaves tangentially.
    After the tuck the residual spin decays (tau from spinSettle), and the closing
    seam's plane is rotated level (normal -> +Y). Both finish exactly at spinSettle.end.

Dust
    3200 seeded particles. Free particles drift in closed form (sum of sines plus a
    slow right-to-left advection) on an eased clock that stops during the freeze.
    Captured particles (the capturedFraction) start in a half-shell on the sphere's
    right (+x) side and hang there (no advection) until gathered. Each has a seeded capture time and duration inside the capture
    window and eases (captureEase 'gather', from rest) to its landing point, fixed in the world: strip wound
    just behind the contact. It flies around the ball (radius and direction about S
    eased apart, never through it), then rides R(f) and is buried by later wraps.

Cadence (section 11): the making is on twos: L, peel, the tip breath and the ball's turn while winding.
The settle after the tuck, the dust drift and the dust's capture flight are on ones, as is the camera.
"""
from __future__ import annotations

import json
import math
import os
from dataclasses import dataclass

import numpy as np

from camera_math import cubic_bezier_ease
from timeline_math import Timeline, on_twos, seed_int, smoothstep

GOLDEN_ANGLE = math.pi * (3.0 - math.sqrt(5.0))  # 137.507...


# ---------------------------------------------------------------- rotations
def axis_angle_matrix(axis: np.ndarray, angle: float) -> np.ndarray:
    a = np.asarray(axis, float)
    n = np.linalg.norm(a)
    if n < 1e-15 or abs(angle) < 1e-15:
        return np.eye(3)
    x, y, z = a / n
    c, s, C = math.cos(angle), math.sin(angle), 1 - math.cos(angle)
    return np.array(
        [
            [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
            [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
            [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
        ]
    )


def matrix_axis_angle(m: np.ndarray):
    ang = math.acos(max(-1.0, min(1.0, (np.trace(m) - 1) / 2)))
    if ang < 1e-12:
        return np.array([0.0, 1.0, 0.0]), 0.0
    ax = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]])
    n = np.linalg.norm(ax)
    if n < 1e-12:  # angle ~ pi
        w, v = np.linalg.eigh((m + m.T) / 2)
        ax = v[:, np.argmax(w)]
        n = 1.0
    return ax / n, ang


def shortest_arc(a: np.ndarray, b: np.ndarray):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    ax = np.cross(a, b)
    s, c = np.linalg.norm(ax), float(np.dot(a, b))
    if s < 1e-12:
        if c > 0:
            return np.array([0.0, 1.0, 0.0]), 0.0
        perp = np.cross(a, [1.0, 0.0, 0.0])
        if np.linalg.norm(perp) < 1e-6:
            perp = np.cross(a, [0.0, 0.0, 1.0])
        return perp / np.linalg.norm(perp), math.pi
    return ax / s, math.atan2(s, c)


def _unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


# ---------------------------------------------------------------- polylines
class Polyline:
    """A densely sampled curve evaluated by arc length (linear interpolation between samples)."""

    def __init__(self, pts: np.ndarray):
        self.pts = np.asarray(pts, float)
        seg = np.linalg.norm(np.diff(self.pts, axis=0), axis=1)
        self.cum = np.concatenate([[0.0], np.cumsum(seg)])
        self.length = float(self.cum[-1])

    def at(self, u: np.ndarray) -> np.ndarray:
        u = np.clip(np.asarray(u, float), 0.0, self.length)
        i = np.clip(np.searchsorted(self.cum, u, side="right") - 1, 0, len(self.cum) - 2)
        span = self.cum[i + 1] - self.cum[i]
        t = np.where(span > 0, (u - self.cum[i]) / np.where(span > 0, span, 1), 0.0)[..., None]
        return self.pts[i] * (1 - t) + self.pts[i + 1] * t

    def tangent_at(self, u: float) -> np.ndarray:
        h = 1e-3
        a = self.at(max(0.0, u - h))
        b = self.at(min(self.length, u + h))
        return _unit(b - a)

    def trimmed(self, length: float) -> "Polyline":
        if length >= self.length:
            # Extend straight along the end tangent (the spec allows extending the last point).
            d = _unit(self.pts[-1] - self.pts[-2])
            extra = self.pts[-1] + d * (length - self.length)
            return Polyline(np.vstack([self.pts, extra]))
        end = self.at(length)
        keep = self.cum < length
        return Polyline(np.vstack([self.pts[keep], end]))


def catmull_rom_centripetal(points: np.ndarray, samples_per_segment: int = 2000) -> np.ndarray:
    p = np.asarray(points, float)
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        t1 = np.linalg.norm(p1 - p0) ** 0.5
        t2 = t1 + np.linalg.norm(p2 - p1) ** 0.5
        t3 = t2 + np.linalg.norm(p3 - p2) ** 0.5
        t = np.linspace(t1, t2, samples_per_segment + 1)[:, None]
        a1 = (t1 - t) / t1 * p0 + t / t1 * p1
        a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
        a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
        b1 = (t2 - t) / t2 * a1 + t / t2 * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
        out.append(c if i == 1 else c[1:])
    return np.vstack(out)


def cubic_bezier(p0, p1, p2, p3, n: int) -> np.ndarray:
    t = np.linspace(0.0, 1.0, n + 1)[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t**2 * p2 + t**3 * p3


_ENVELOPE = None
ENVELOPE_PATH = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures", "T_word_envelope"))


def _envelope():
    global _ENVELOPE
    if _ENVELOPE is None:
        try:
            with open(ENVELOPE_PATH + ".json", encoding="utf-8") as fh:
                meta = json.load(fh)
            _ENVELOPE = (np.load(ENVELOPE_PATH + ".npy").astype(np.float64), meta)
        except FileNotFoundError:
            _ENVELOPE = (None, None)
    return _ENVELOPE


def clay_height(x, z):
    """The surface the strip lies on: the word's upper envelope (heightmap_from_mask.py) under a strip's
    half-width, so paper bridges the hollows and rides over the burrs. 0 away from the word, and
    everywhere if the envelope has not been built."""
    x = np.asarray(x, float)
    z = np.asarray(z, float)
    env, meta = _envelope()
    if env is None:
        return np.zeros_like(x)
    c = meta["cellR"]
    u = (x - meta["xMin"]) / c - 0.5
    v = (z - meta["zMin"]) / c - 0.5
    rows, cols = env.shape
    inside = (u >= 0) & (v >= 0) & (u <= cols - 1) & (v <= rows - 1)
    u = np.clip(u, 0, cols - 1.000001)
    v = np.clip(v, 0, rows - 1.000001)
    i, j = np.floor(v).astype(int), np.floor(u).astype(int)
    fv, fu = v - i, u - j
    out = (env[i, j] * (1 - fu) * (1 - fv) + env[i, j + 1] * fu * (1 - fv)
           + env[i + 1, j] * (1 - fu) * fv + env[i + 1, j + 1] * fu * fv)
    return np.where(inside, out, 0.0)


# ---------------------------------------------------------------- state containers
@dataclass
class StripState:
    frame: int
    f2: int
    L: float  # wound length
    s_lift: float  # material coordinate at the clay contact (shader driver)
    peel: float
    R: np.ndarray  # sphere orientation, sphere-local -> world
    s: np.ndarray  # (N+1,) material coordinates
    centre: np.ndarray  # (N+1, 3) centreline, world (spec space)
    normal: np.ndarray  # (N+1, 3) surface normal of the strip
    binormal: np.ndarray  # (N+1, 3) across the strip
    lift: np.ndarray  # (N+1,)
    wound: np.ndarray  # (N+1,) bool
    depth: np.ndarray = None  # (N+1,) r of strip past the contact onto the ball (<= 0 off the ball)


class StripRig:
    KAPPA = 0.5523  # quarter-circle Bezier handle ratio, for the free span
    TIP_BREATH_HEIGHT = 0.03
    TIP_BREATH_LENGTH = 0.5
    TAIL_HOVER = 0.004
    WOUND_TILT_MEAN = 1.1  # rad, polar angle of the wrap axis
    WOUND_TILT_SWING = 0.35  # rad, slow tilt amplitude over all wraps
    SEAM_HOLD_EASE = 0.25  # wraps over which the axis eases to a stop before the last wrap (the seam is planar)
    DUST_LAND_SPREAD = 0.6  # r of strip behind the contact where gathered dust lands
    SECTION_BEND = 0.4  # r of strip past the contact over which the section bends from flat to the ball's curve

    def __init__(self, spec: dict, n_segments: int = 5200, dense: int = 240000):
        world, tl = spec["world"], spec["timeline"]
        self.tl = Timeline(tl)
        st = world["strip"]
        self.S = np.array(world["sphere"]["centre"], float)
        self.width = st["width"]
        self.cup = st["cupLift"]
        self.wraps = st["wraps"]
        self.rho0, self.rho1 = st["layerRadius"]
        self.lift_length = st["liftOffLength"]
        self.F = np.array(st["feedPointWorld"], float)
        self.n_segments = n_segments
        ev = tl["events"]
        self.peel_frames = ev["peelOff"]
        self.breath_frames = ev["tipBreath"]
        self.tuck = ev["tuck"]
        ss = tl["curves"]["spinSettle"]
        self.settle_start, self.settle_end, self.tau = ss["start"], ss["end"], ss["tauFrames"]
        self.seam_rest_normal = np.array(ss["seamPlaneNormalAtRest"], float)

        # Wound path, densely sampled in theta, then arc-length tabled.
        self._theta = np.linspace(0.0, 2 * math.pi * self.wraps, dense + 1)
        pts = self.wound_theta(self._theta)
        seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
        self._cumW = np.concatenate([[0.0], np.cumsum(seg)])
        self.S_total = float(self._cumW[-1])

        # Contact frame on the sphere (fixed in the world).
        self.n_C, self.t_C = self._contact_frame()

        # Tail, trimmed so its arc length equals S_total.
        cps = np.array(st["tailControlPoints"], float)
        xz = catmull_rom_centripetal(cps)
        y = clay_height(xz[:, 0], xz[:, 1]) + self.TAIL_HOVER
        tail_full = Polyline(np.column_stack([xz[:, 0], y, xz[:, 1]]))
        self.tail_untrimmed_length = tail_full.length
        self.tail = tail_full.trimmed(self.S_total)
        self.T0 = self.tail.pts[0]
        self.T0_tangent = self.tail.tangent_at(0.0)

        self.s = np.linspace(0.0, self.S_total, n_segments + 1)

        # Dust (static seeded parameters; positions are evaluated per frame).
        self._init_dust(tl["curves"]["dust"], world)

    # ------------------------------------------------------------ wound path
    def axis_t(self, t):
        """The wrap parameter that drives the axis: t until a quarter-wrap before the last wrap, then eased (C1)
        to a stop at the last wrap's start, and held through it."""
        t = np.asarray(t, float)
        t1 = self.wraps - 1.0
        t0 = t1 - self.SEAM_HOLD_EASE
        d = np.clip(t - t0, 0.0, t1 - t0)
        return np.where(t <= t0, t, t0 + d - d * d / (2 * (t1 - t0)))

    def wound_theta(self, theta: np.ndarray) -> np.ndarray:
        t = np.asarray(theta, float) / (2 * math.pi)
        rho = self.rho0 + (self.rho1 - self.rho0) * t / self.wraps
        ta = self.axis_t(t)
        phi = GOLDEN_ANGLE * ta
        psi = self.WOUND_TILT_MEAN + self.WOUND_TILT_SWING * np.sin(2 * math.pi * ta / self.wraps)
        c, s = np.cos(theta), np.sin(theta)
        x, y, z = c, s * np.cos(psi), s * np.sin(psi)
        cp, sp = np.cos(phi), np.sin(phi)
        return rho[..., None] * np.stack([x * cp - y * sp, x * sp + y * cp, z], axis=-1)

    def wrap_axis(self, theta: float) -> np.ndarray:
        t = float(self.axis_t(theta / (2 * math.pi)))
        phi = GOLDEN_ANGLE * t
        psi = self.WOUND_TILT_MEAN + self.WOUND_TILT_SWING * math.sin(2 * math.pi * t / self.wraps)
        ax = np.array([0.0, -math.sin(psi), math.cos(psi)])  # Rx(psi) * e_z
        cp, sp = math.cos(phi), math.sin(phi)
        return np.array([ax[0] * cp - ax[1] * sp, ax[0] * sp + ax[1] * cp, ax[2]])

    def theta_of_s(self, s):
        return np.interp(s, self._cumW, self._theta)

    def W(self, s):
        return self.wound_theta(self.theta_of_s(s))

    def W_tangent(self, s):
        th = self.theta_of_s(s)
        h = 1e-5
        return _unit(self.wound_theta(np.asarray(th) + h) - self.wound_theta(np.asarray(th) - h))

    def seam_axis_local(self) -> np.ndarray:
        """Plane normal of the closing seam (the last wrap), sphere-local."""
        return self.wrap_axis(self._theta[-1])

    def seam_local(self, n: int = 720) -> np.ndarray:
        """The last wrap of the strip (where the ember seam runs), sphere-local points."""
        wrap_len = self.S_total - float(np.interp(2 * math.pi * (self.wraps - 1), self._theta, self._cumW))
        return self.W(np.linspace(self.S_total - wrap_len, self.S_total, n + 1))

    # ------------------------------------------------------------ contact and free span
    def _contact_frame(self):
        d_vec = self.F - self.S
        d = np.linalg.norm(d_vec)
        u = d_vec / d
        up = np.array([0.0, 1.0, 0.0])
        v = _unit(up - np.dot(up, u) * u)
        beta = math.acos(self.rho1 / d)  # tangent point seen from F, upper solution
        n = math.cos(beta) * u + math.sin(beta) * v
        C = self.S + self.rho1 * n
        t = self.F - C
        t = _unit(t - np.dot(t, n) * n)
        return n, t

    def rho_at(self, s: float) -> float:
        return float(np.linalg.norm(self.W(s)))

    def free_span(self, L: float, n: int = 800) -> Polyline:
        """Contact -> clay. Handles are KAPPA times the drop and the run, so the span is close to
        a quarter-ellipse: it leaves the sphere along t_C and lands on the clay along the tail."""
        C = self.S + self.rho_at(L) * self.n_C
        drop = abs(float(np.dot(C - self.T0, self.t_C)))
        run = abs(float(np.dot(self.T0 - C, self.T0_tangent)))
        p1 = C + self.KAPPA * drop * self.t_C
        p2 = self.T0 - self.KAPPA * run * self.T0_tangent
        return Polyline(cubic_bezier(C, p1, p2, self.T0, n))

    def feed(self, q: np.ndarray, span: Polyline) -> np.ndarray:
        q = np.asarray(q, float)
        lam = span.length
        out = np.empty(q.shape + (3,))
        in_span = q < lam
        out[in_span] = span.at(q[in_span])
        out[~in_span] = self.tail.at(q[~in_span] - lam)
        return out

    # ------------------------------------------------------------ orientation
    def R_contact(self, L: float) -> np.ndarray:
        e1 = _unit(self.W(L))
        tw = self.W_tangent(L)
        e2 = _unit(tw - np.dot(tw, e1) * e1)
        e3 = np.cross(e1, e2)
        E1, E2 = self.n_C, self.t_C
        E3 = np.cross(E1, E2)
        return np.column_stack([E1, E2, E3]) @ np.column_stack([e1, e2, e3]).T

    def _settle_params(self):
        if not hasattr(self, "_settle_cache"):
            R_tuck = self.R_contact(self.S_total)
            prev = self.L_of(self.tuck - 2)
            R_prev = self.R_contact(prev)
            ax, ang = matrix_axis_angle(R_tuck @ R_prev.T)
            omega = ang / 2.0  # rad per frame at the tuck
            span = self.settle_end - self.settle_start
            norm = 1 - math.exp(-span / self.tau)
            spin_total = omega * self.tau * norm
            R_spun = axis_angle_matrix(ax, spin_total) @ R_tuck
            q_ax, q_ang = shortest_arc(R_spun @ self.seam_axis_local(), self.seam_rest_normal)
            self._settle_cache = (R_tuck, ax, spin_total, q_ax, q_ang, norm, omega)
        return self._settle_cache

    def R_of(self, f: float) -> np.ndarray:
        """While winding (before spinSettle.start) the ball turns with the strip as it is reeled, at the
        winding's cadence (wind.cadence: twos by default). The settle after the tuck is on ones (section 11):
        no hand is turning it any more."""
        f = float(f)
        if f < self.settle_start:
            return self.R_contact(self.L_of(f))
        R_tuck, ax, spin_total, q_ax, q_ang, norm, _ = self._settle_params()
        if f >= self.settle_end:
            g = 1.0
        else:
            g = (1 - math.exp(-(f - self.settle_start) / self.tau)) / norm
        return axis_angle_matrix(q_ax, q_ang * g) @ axis_angle_matrix(ax, spin_total * g) @ R_tuck

    # ------------------------------------------------------------ reeling
    def L_of(self, f: float) -> float:
        return self.tl.wind(f) * self.S_total

    def peel_of(self, f: float) -> float:
        a, b = self.peel_frames
        return float(smoothstep(a, b, on_twos(f)))

    def state(self, f: float) -> StripState:
        f2 = int(on_twos(f))
        L = self.L_of(f)  # at the winding's cadence (tl.wind applies it)
        peel = self.peel_of(f2)
        R = self.R_of(f)  # twos while winding, ones in the settle
        span = self.free_span(L)
        lam = span.length
        s = self.s
        q = s - L + lam * (1.0 - peel)
        wound = q <= 1e-12  # the material at the contact is on the sphere (and the end, after the tuck)
        P = np.empty((len(s), 3))
        N = np.empty((len(s), 3))
        if wound.any():
            Wl = self.W(s[wound])
            P[wound] = self.S + Wl @ R.T
            N[wound] = _unit(Wl) @ R.T
        fed = ~wound
        if fed.any():
            qf = q[fed]
            P[fed] = self.feed(qf, span)
            h = smoothstep(0.0, lam, qf)[:, None]
            N[fed] = _unit((1 - h) * self.n_C + h * np.array([0.0, 1.0, 0.0]))
        # tip breath: a small lift of the resting tip
        b0, b1 = self.breath_frames
        if b0 <= f2 <= b1 and peel == 0.0:
            amp = self.TIP_BREATH_HEIGHT * math.sin(math.pi * (f2 - b0) / (b1 - b0))
            P[:, 1] += amp * (1 - smoothstep(0.0, self.TIP_BREATH_LENGTH, s))
        T = np.gradient(P, axis=0)
        T = _unit(T)
        N = _unit(N - np.sum(N * T, axis=1, keepdims=True) * T)
        B = _unit(np.cross(T, N))
        s_lift = L + lam * peel
        lift = 1.0 - smoothstep(s_lift - self.lift_length, s_lift, s)
        return StripState(int(round(f)), f2, L, s_lift, peel, R, s, P, N, B, lift, wound, -q)

    def sections(self, st: StripState) -> np.ndarray:
        """(N+1, 3, 3): left edge, centre, right edge per station. Edges cup up by cupLift.

        Off the ball the section is straight across (binormal). On the ball (v002) it follows the ball: each edge
        lies half a width along the great circle across the strip, at the centre's own radius (plus the cup), so a
        wide strip nests in its layer instead of standing out through the layers above it (a straight section of
        width 0.8 stands 0.1 r proud at the innermost wrap, against 0.026 r between wraps). The section bends from
        straight to curved over SECTION_BEND r past the contact; the strip's end presses onto the ball at the tuck."""
        hw = self.width / 2
        flat_l = st.centre - hw * st.binormal + self.cup * st.normal
        flat_r = st.centre + hw * st.binormal + self.cup * st.normal
        d = st.centre - self.S
        rho = np.maximum(np.linalg.norm(d, axis=1), hw)
        c = d / rho[:, None]
        b = st.binormal - np.sum(st.binormal * c, axis=1, keepdims=True) * c
        b /= np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-12)
        a = (hw / rho)[:, None]
        r_edge = (rho + self.cup)[:, None]
        ball_l = self.S + r_edge * (np.cos(a) * c - np.sin(a) * b)
        ball_r = self.S + r_edge * (np.cos(a) * c + np.sin(a) * b)
        depth = st.depth if st.depth is not None else np.where(st.wound, np.inf, 0.0)
        w = np.where(st.wound, smoothstep(0.0, self.SECTION_BEND, depth), 0.0)
        # From the tuck the end lies on the ball too: it presses down on the tuck's own frame, the impact, so the
        # wound strip is rigid from there on (bake_strip checks this; the ember rides it).
        if st.frame >= self.tuck:
            w = np.where(st.wound, 1.0, w)
        w = w[:, None]
        left = (1 - w) * flat_l + w * ball_l
        right = (1 - w) * flat_r + w * ball_r
        return np.stack([left, st.centre, right], axis=1)

    # ------------------------------------------------------------ dust
    def _init_dust(self, dust: dict, world: dict):
        rng = np.random.default_rng(seed_int(dust["seed"]))
        n = dust["count"]
        n_cap = int(round(n * dust["capturedFraction"]))
        self.dust_count, self.dust_captured = n, n_cap
        w0, w1 = dust["captureWindow"]
        e0, e1 = dust["captureEaseFrames"]
        self.dust_freeze = dust["freeze"]
        vol = world["volume"]["size"]
        cx, cz = world["clay"]["centre"][0], world["clay"]["centre"][2]
        base = np.column_stack(
            [
                cx + (rng.random(n) - 0.5) * vol[0],
                0.05 + rng.random(n) * (vol[1] - 0.05),
                cz + (rng.random(n) - 0.5) * vol[2],
            ]
        )
        # Captured particles start in a shell around the sphere (1.3 r to 5 r), above the clay.
        dirs = _unit(rng.normal(size=(n_cap, 3)))
        dirs[:, 0] = np.abs(dirs[:, 0])  # from the right (+x) side: gathered dust travels right to left (section 6)
        radii = 1.3 + rng.random(n_cap) * 3.7
        shell = self.S + dirs * radii[:, None]
        shell[:, 1] = np.maximum(shell[:, 1], 0.05)
        base[:n_cap] = shell
        self.dust_base = base
        self.dust_amp = 0.04 + rng.random((n, 3)) * 0.1
        self.dust_omega = 2 * math.pi / (90 + rng.random((n, 3)) * 150)
        self.dust_phase = rng.random((n, 3)) * 2 * math.pi
        self.dust_advect = -0.004  # r per frame along x: right to left
        dur = e0 + rng.random(n_cap) * (e1 - e0)
        tc = w0 + rng.random(n_cap) * (w1 - dur - w0)
        self.dust_tc, self.dust_dur = tc, dur
        land_L = np.array([self.L_of(t + d) for t, d in zip(tc, dur)])
        # Land on the strip just wound, close behind the contact (the outside at landing); later wraps bury it
        # in the seams (section 19.3). The flight aims at that landing point, fixed in the world, so it never
        # chases the turning ball; after landing the particle rides R(f).
        s_land = land_L - rng.random(n_cap) * np.minimum(land_L, self.DUST_LAND_SPREAD)
        self.dust_land_s = s_land  # material coordinate each gathered grain lands on (M3: the seam crust)
        self.dust_target_local = self.W(s_land) * (1 + 0.01 / np.maximum(np.linalg.norm(self.W(s_land), axis=1), 1e-6))[:, None]
        self.dust_land_world = np.array([self.S + self.R_of(t + d) @ loc for t, d, loc in zip(tc, dur, self.dust_target_local)])
        x1, y1, x2, y2 = dust.get("captureEaseBezier", [0.35, 0.0, 0.15, 1.0])
        xs = np.linspace(0.0, 1.0, 2001)
        ease = cubic_bezier_ease(x1, y1, x2, y2)
        ys = np.array([ease(x) for x in xs])
        self._gather = lambda e: np.interp(e, xs, ys)
        self.dust_kind = rng.choice([0, 1, 2], size=n, p=[0.62, 0.35, 0.03])  # clay grain, fibre, ink droplet

    def dust_clock(self, f: float) -> float:
        """Drift time; it runs at full speed, eases to a stop over the freeze, and stays stopped."""
        a, b = self.dust_freeze
        if f <= a:
            return float(f)
        x = min(1.0, (f - a) / (b - a))
        return a + (b - a) * (x - x**3 + 0.5 * x**4)  # integral of 1 - smoothstep

    def dust_positions(self, f: float) -> np.ndarray:
        """Dust is air (section 11): drift and the capture flight run on ones. A captured particle's
        target rides R(f), so once it lands it moves with the ball, at the ball's cadence."""
        f = float(f)
        tau = self.dust_clock(f)
        free = self.dust_base + self.dust_amp * np.sin(self.dust_omega * tau + self.dust_phase) - self.dust_amp * np.sin(self.dust_phase)
        free[self.dust_captured :, 0] += self.dust_advect * tau  # the air's drift; dust to be gathered hangs by the ball
        free[:, 1] = np.maximum(free[:, 1], 0.03)
        n_cap = self.dust_captured
        R = self.R_of(f)
        target = self.S + self.dust_target_local @ R.T
        e = np.clip((f - self.dust_tc) / self.dust_dur, 0.0, 1.0)
        e = self._gather(e)  # timeline dust.captureEase: from rest, long soft landing
        out = free.copy()
        # Fly around the ball, not through it: radius and direction about S are eased separately, so the
        # radius goes monotonically from the drift's to the landing's and never dips inside the layers.
        landed = e >= 1.0
        aim = np.where(landed[:, None], target, self.dust_land_world)
        a, b = free[:n_cap] - self.S, aim - self.S
        ra, rb = np.linalg.norm(a, axis=1), np.linalg.norm(b, axis=1)
        ua, ub = a / ra[:, None], b / rb[:, None]
        om = np.arccos(np.clip(np.sum(ua * ub, axis=1), -1.0, 1.0))
        so = np.sin(om)
        small = so < 1e-6
        wa = np.where(small, 1 - e, np.sin((1 - e) * om) / np.where(small, 1, so))
        wb = np.where(small, e, np.sin(e * om) / np.where(small, 1, so))
        u = wa[:, None] * ua + wb[:, None] * ub
        u /= np.linalg.norm(u, axis=1, keepdims=True)
        out[:n_cap] = self.S + ((1 - e) * ra + e * rb)[:, None] * u
        out[:n_cap, 1] = np.where(e < 1, np.maximum(out[:n_cap, 1], 0.03), out[:n_cap, 1])
        return out
