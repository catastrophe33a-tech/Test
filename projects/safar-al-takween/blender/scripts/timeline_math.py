"""Timeline curves, identical to the JavaScript helpers.

These must give the same numbers as remotion/src/lib/curves.ts and
exp01-kuwwirat/storyboard/tools/build-storyboard.js (tests/test_timeline_math.py
pins reference values computed by the JS code). Everything is a pure function of
the frame: no state, no wall clock, no unseeded randomness.
"""
from __future__ import annotations

import hashlib
import math

import numpy as np


def on_twos(f):
    """Stop-motion cadence: every pose is held for two frames."""
    return np.floor(np.asarray(f, dtype=float) / 2.0) * 2.0 if np.ndim(f) else math.floor(f / 2) * 2


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=float) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Monotone:
    """Monotone cubic Hermite (Fritsch-Carlson with Brodlie tangents). No overshoot."""

    def __init__(self, keys):
        self.xs = [float(k[0]) for k in keys]
        self.ys = [float(k[1]) for k in keys]
        xs, ys, n = self.xs, self.ys, len(keys)
        d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
        m = [0.0] * n
        m[0], m[n - 1] = d[0], d[n - 2]
        for i in range(1, n - 1):
            if d[i - 1] * d[i] <= 0:
                m[i] = 0.0
            else:
                m[i] = (3 * (xs[i + 1] - xs[i - 1])) / (
                    (2 * xs[i + 1] - xs[i] - xs[i - 1]) / d[i - 1] + (xs[i + 1] + xs[i] - 2 * xs[i - 1]) / d[i]
                )
        self.m = m

    def __call__(self, x: float) -> float:
        xs, ys, m = self.xs, self.ys, self.m
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = 0
        while x > xs[i + 1]:
            i += 1
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]


def seed_int(name: str) -> int:
    """Stable 64-bit seed from a spec seed string (e.g. 'dust-exp01')."""
    return int.from_bytes(hashlib.sha256(name.encode("utf-8")).digest()[:8], "little")


def _hash01(i: int, seed: int) -> float:
    h = hashlib.sha256(f"{seed}:{i}".encode()).digest()
    return int.from_bytes(h[:8], "little") / 2.0**64


class Timeline:
    def __init__(self, timeline_spec: dict):
        self.spec = timeline_spec
        c = timeline_spec["curves"]
        self.fps = timeline_spec["fps"]
        self.duration = timeline_spec["durationInFrames"]
        self.last_frame = self.duration - 1
        self._wind = Monotone(c["wind"]["keys"])
        self.wind_cadence = c["wind"].get("cadence", "twos")
        if self.wind_cadence not in ("twos", "ones"):
            raise ValueError(f"wind.cadence must be twos or ones, not {self.wind_cadence!r}")
        self._lamp = Monotone(c["lamp"]["keys"])
        self._lamp_keys = c["lamp"]["keys"]
        self._lamp_dim_in_cubic = c["lamp"].get("easeOnDim") == "inCubic"
        self._contour = Monotone(c["contourBoil"]["globalOpacity"]["keys"])
        self.ember_spec = c["ember"]
        self.flicker_spec = c["flicker"]
        self._flicker_seed = seed_int(c["flicker"]["seed"])
        self.events = timeline_spec["events"]

    def wind_frame(self, f: float) -> float:
        """The frame the winding is drawn at: on twos (the spec's default), or on ones."""
        return on_twos(f) if self.wind_cadence == "twos" else float(f)

    def wind(self, f: float) -> float:
        """Wound fraction w(f), sampled at the spec's cadence (wind.cadence)."""
        return self._wind(self.wind_frame(f))

    def lamp(self, f: float) -> float:
        """Lamp multiplier before flicker. The last segment (the dim) is inCubic when the spec says so."""
        a, b = self._lamp_keys[-2], self._lamp_keys[-1]
        if self._lamp_dim_in_cubic and f > a[0]:
            t = min(1.0, (f - a[0]) / (b[0] - a[0]))
            return a[1] + (b[1] - a[1]) * t**3
        return self._lamp(f)

    def flicker(self, f: float) -> float:
        """1 + amplitude * smooth value noise, on twos. Seeded; deterministic."""
        fs = self.flicker_spec
        x = on_twos(f) * fs["frequency"]
        i = math.floor(x)
        t = x - i
        t = t * t * (3 - 2 * t)
        a = _hash01(i, self._flicker_seed) * 2 - 1
        b = _hash01(i + 1, self._flicker_seed) * 2 - 1
        return 1.0 + fs["amplitude"] * (a + (b - a) * t)

    def ember(self, f: float) -> float:
        e = self.ember_spec
        r0, r1 = e["rampIn"]
        if f < r0:
            return 0.0
        if f < r1:
            v = (f - r0) / (r1 - r0)
        else:
            br = e["breath"]
            v = 1 + br["amplitude"] * math.sin(2 * math.pi * (f - br["startFrame"]) / br["periodFrames"])
        o0, o1 = e["fadeOut"]
        if f >= o0:
            v *= 1 - (f - o0) / (o1 - o0)
        return max(0.0, v)

    def contour_opacity(self, f: float) -> float:
        return self._contour(f)

    def event(self, name):
        return self.events[name]
