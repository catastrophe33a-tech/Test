"""The camera path, evaluated per frame from spec/camera.json (ART_DIRECTION.md section 17).

Pure numpy, no bpy: build_scene.py bakes one key per frame from this, and
review_m0.py prints and plots the same numbers. Spec space is Y-up.

Path model
- Moving keys K0..K4 form one centripetal Catmull-Rom chain. The crane K5 -> K6
  is a second chain through the crane control point. K4 -> K5 and K6 -> end are holds.
- Within each moving segment, the segment's ease maps time to *arc length*, so the
  ease alone sets the speed profile.
- Orientation: per-key look-at (up +Y, or the key's `up`), quaternion slerp with the
  same eased parameter. The crane never re-aims with look-at; it slerps.
- Lens: interpolated with the same eased parameter.
- Micro-drift (frames 240-305) is added with a sine window, so it starts and ends at zero.
- The camera is evaluated on ones (it is the only thing that moves continuously).
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np


# ---------------------------------------------------------------- easing
def cubic_bezier_ease(x1: float, y1: float, x2: float, y2: float):
    """CSS-style cubic-bezier(x1, y1, x2, y2) as a function of time fraction u in [0, 1]."""

    def bez(t, a, b):
        return 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t**2 * b + t**3

    def ease(u: float) -> float:
        u = min(1.0, max(0.0, u))
        lo, hi = 0.0, 1.0
        for _ in range(60):  # bisection: x(t) is monotone for x1, x2 in [0, 1]
            mid = 0.5 * (lo + hi)
            if bez(mid, x1, x2) < u:
                lo = mid
            else:
                hi = mid
        return bez(0.5 * (lo + hi), y1, y2)

    return ease


def smooth01(t: float) -> float:
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- quaternions (w, x, y, z)
def quat_from_matrix(m: np.ndarray) -> np.ndarray:
    t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1.0) * 2
        q = [0.25 * s, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = [(m[2, 1] - m[1, 2]) / s, 0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s]
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = [(m[0, 2] - m[2, 0]) / s, (m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s]
    else:
        s = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = [(m[1, 0] - m[0, 1]) / s, (m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s]
    q = np.array(q)
    return q / np.linalg.norm(q)


def quat_to_matrix(q: np.ndarray) -> np.ndarray:
    w, x, y, z = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


def slerp(q0: np.ndarray, q1: np.ndarray, t: float) -> np.ndarray:
    d = float(np.dot(q0, q1))
    if d < 0:
        q1, d = -q1, -d
    if d > 0.9995:
        q = q0 + t * (q1 - q0)
        return q / np.linalg.norm(q)
    th = math.acos(d)
    return (math.sin((1 - t) * th) * q0 + math.sin(t * th) * q1) / math.sin(th)


def look_at_matrix(position, target, up) -> np.ndarray:
    """Camera rotation (columns = local X, Y, Z in world); the camera looks down local -Z."""
    fwd = np.asarray(target, float) - np.asarray(position, float)
    fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, np.asarray(up, float))
    right /= np.linalg.norm(right)
    true_up = np.cross(right, fwd)
    return np.column_stack([right, true_up, -fwd])


# ---------------------------------------------------------------- centripetal Catmull-Rom
def _catmull_rom_dense(points: np.ndarray, samples_per_segment: int = 400):
    """Dense samples of a centripetal Catmull-Rom chain through `points` (phantom ends by reflection)."""
    p = np.asarray(points, float)
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    segs = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        t0 = 0.0
        t1 = t0 + max(np.linalg.norm(p1 - p0), 1e-9) ** 0.5
        t2 = t1 + max(np.linalg.norm(p2 - p1), 1e-9) ** 0.5
        t3 = t2 + max(np.linalg.norm(p3 - p2), 1e-9) ** 0.5
        t = np.linspace(t1, t2, samples_per_segment + 1)[:, None]
        a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
        a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
        a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
        segs.append(c)
    return segs


class _ArcPath:
    """A polyline sampled densely, evaluated by arc-length fraction."""

    def __init__(self, pts: np.ndarray):
        self.pts = pts
        seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
        self.cum = np.concatenate([[0.0], np.cumsum(seg)])
        self.length = float(self.cum[-1])

    def at_fraction(self, u: float) -> np.ndarray:
        s = min(1.0, max(0.0, u)) * self.length
        return np.array([np.interp(s, self.cum, self.pts[:, k]) for k in range(3)])


# ---------------------------------------------------------------- the rig
@dataclass
class CameraSample:
    frame: int
    position: np.ndarray  # spec space
    rotation: np.ndarray  # 3x3, columns = camera X, Y, Z (looks down -Z)
    lens_mm: float
    focus_distance: float
    f_stop: float
    segment: str

    @property
    def forward(self) -> np.ndarray:
        return -self.rotation[:, 2]

    @property
    def up(self) -> np.ndarray:
        return self.rotation[:, 1]


class CameraRig:
    RACK = 12  # frames of focus pull at each beat change

    def __init__(self, camera_spec: dict, timeline_spec: dict, world_spec: dict):
        self.spec = camera_spec
        self.keys = camera_spec["keys"]
        self.last_frame = timeline_spec["durationInFrames"] - 1
        self.beats = timeline_spec["beats"]
        self.S = np.array(world_spec["sphere"]["centre"], float)
        self.eases = {name: cubic_bezier_ease(*v) for name, v in camera_spec["eases"].items()}
        ks = self.keys
        self.key_rot = []
        for k in ks:
            target = np.array(k["target"], float)
            self.key_rot.append(quat_from_matrix(look_at_matrix(k["position"], target, k.get("up", [0, 1, 0]))))
        # Chain A: K0..K4. One dense polyline per segment, so ease maps to arc length per segment.
        chain_a = [k["position"] for k in ks[:5]]
        self.paths_a = [_ArcPath(seg) for seg in _catmull_rom_dense(np.array(chain_a))]
        # Chain B: K5 -> crane control point -> K6, as one arc-length path.
        crane = np.array([ks[5]["position"], camera_spec["craneControlPoint"], ks[6]["position"]], float)
        segs_b = _catmull_rom_dense(crane)
        self.path_b = _ArcPath(np.vstack([segs_b[0], segs_b[1][1:]]))
        md = camera_spec["microDrift"]
        self.drift_frames, self.drift_amp, self.drift_periods = md["frames"], md["amplitude"], md["periodFrames"]

    # -- focus
    def _beat_of(self, f: float) -> str:
        for b in self.beats:
            if b["start"] <= f <= b["end"]:
                return b["id"]
        return self.beats[-1]["id"]

    def _focus_point(self, beat: str, position, fwd, target):
        if beat in ("B0", "B1"):
            return np.asarray(target, float)  # the strip line under the camera's aim
        if beat in ("B2", "B3", "B4"):
            return self.S
        # B5: where the view ray meets the clay (y = 0)
        if fwd[1] < -1e-6:
            return position + fwd * (-position[1] / fwd[1])
        return np.asarray(target, float)

    def _fstop(self, beat: str) -> float:
        fs = self.spec["focus"]
        if beat in ("B2", "B3", "B4"):
            return fs["B2-B4"]["fStop"]
        return fs[beat]["fStop"]

    # -- evaluation
    def _segment(self, f: float):
        ks = self.keys
        for i in range(len(ks) - 1):
            if ks[i]["frame"] <= f < ks[i + 1]["frame"]:
                return i
        return len(ks) - 1  # after the last key: hold

    def sample(self, frame: float) -> CameraSample:
        ks = self.keys
        f = float(frame)
        i = self._segment(f)
        if i >= len(ks) - 1:  # hold on K6
            k = ks[-1]
            pos, rot, lens, name = np.array(k["position"], float), quat_to_matrix(self.key_rot[-1]), k["lensMm"], f"{k['id']} hold"
            target = np.array(k["target"], float)
        else:
            k0, k1 = ks[i], ks[i + 1]
            u = (f - k0["frame"]) / (k1["frame"] - k0["frame"])
            ease_name = k0["ease"]
            if ease_name == "hold":
                e = 0.0
                pos = np.array(k0["position"], float)
            else:
                e = self.eases[ease_name](u)
                pos = self.paths_a[i].at_fraction(e) if i < 4 else self.path_b.at_fraction(e)
            q = slerp(self.key_rot[i], self.key_rot[i + 1], e)
            rot = quat_to_matrix(q)
            lens = k0["lensMm"] + (k1["lensMm"] - k0["lensMm"]) * e
            target = np.array(k0["target"], float) + (np.array(k1["target"], float) - np.array(k0["target"], float)) * e
            name = f"{k0['id']}->{k1['id']} ({ease_name})"
        # micro-drift, windowed so it is zero at both ends
        d0, d1 = self.drift_frames
        if d0 <= f <= d1:
            t = f - d0
            w = math.sin(math.pi * t / (d1 - d0))
            px, py = self.drift_periods
            pos = pos + self.drift_amp * w * np.array([math.sin(2 * math.pi * t / px), math.sin(2 * math.pi * t / py), 0.0])
        beat = self._beat_of(f)
        fwd = -rot[:, 2]
        focus = float(np.linalg.norm(self._focus_point(beat, pos, fwd, target) - pos))
        fstop = self._fstop(beat)
        # Rack focus: blend from the previous beat's focus over the first RACK frames of a beat.
        b_index = [b["id"] for b in self.beats].index(beat)
        if b_index > 0:
            start = self.beats[b_index]["start"]
            w = float(smooth01((f - start) / self.RACK))
            if w < 1.0:
                prev = self.beats[b_index - 1]["id"]
                prev_focus = float(np.linalg.norm(self._focus_point(prev, pos, fwd, target) - pos))
                focus = prev_focus + (focus - prev_focus) * w
                fstop = self._fstop(prev) + (fstop - self._fstop(prev)) * w
        return CameraSample(int(round(f)), pos, rot, float(lens), focus, float(fstop), name)

    def bake(self):
        return [self.sample(f) for f in range(self.last_frame + 1)]


def horizontal_fov_deg(lens_mm: float, sensor_mm: float = 36.0) -> float:
    return math.degrees(2 * math.atan(sensor_mm / (2 * lens_mm)))
