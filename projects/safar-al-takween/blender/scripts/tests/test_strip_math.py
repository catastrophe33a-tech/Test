"""ART_DIRECTION.md section 25.5: the strip maths must be continuous, conserve length, keep lift in
[0, 1], land the seam level by spinSettle.end, and be deterministic to the byte."""
import math
import os
import tempfile
import unittest

import numpy as np

from tests import _paths  # noqa: F401
from cache_io import read_pc2, write_pc2
from spec_io import load_spec, to_blender
from strip_math import StripRig, clay_height

REVIEW = [0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333]
# Review frames plus every phase change: breath, peel, winding, tuck, settle.
FRAMES = sorted(set(REVIEW + [98, 100, 108, 110, 112, 116, 118, 120, 122, 130, 140, 168, 205, 220, 224, 226, 230, 236, 240, 246, 252, 270, 335]))
MAX_KINK_DEG = 2.0


def kink_deg(P):
    d = np.diff(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return np.degrees(np.arccos(np.clip(np.sum(d[1:] * d[:-1], axis=1), -1, 1)))


class StripMathTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = load_spec()
        cls.rig = StripRig(cls.spec)
        cls.states = {f: cls.rig.state(f) for f in FRAMES}

    # -- continuity
    def test_wound_path_is_smooth(self):
        P = self.rig.W(self.rig.s)
        self.assertLess(kink_deg(P).max(), MAX_KINK_DEG)

    def test_strip_has_no_kinks(self):
        for f, st in self.states.items():
            k = kink_deg(st.centre)
            self.assertLess(k.max(), MAX_KINK_DEG, f"frame {f}: {k.max():.2f} deg at s={st.s[k.argmax() + 1]:.2f}")

    def test_strip_is_inextensible(self):
        nominal = self.rig.S_total / self.rig.n_segments
        for f, st in self.states.items():
            seg = np.linalg.norm(np.diff(st.centre, axis=0), axis=1)
            self.assertLess(np.abs(seg / nominal - 1).max(), 0.03, f"frame {f}")

    def test_strip_is_continuous_frame_to_frame(self):
        # No point jumps further in two frames than the fastest winding can carry it.
        prev = self.rig.state(0).centre
        for f in range(2, 336, 2):
            cur = self.rig.state(f).centre
            self.assertLess(np.linalg.norm(cur - prev, axis=1).max(), 4.0, f"frame {f}")
            prev = cur

    # -- length
    def test_feed_path_length_equals_S_total(self):
        self.assertAlmostEqual(self.rig.tail.length / self.rig.S_total, 1.0, delta=0.005)

    def test_whole_strip_on_clay_before_peel(self):
        st = self.states[100]
        self.assertFalse(st.wound.any())
        rest = st.centre[st.s > self.rig.TIP_BREATH_LENGTH]
        np.testing.assert_allclose(rest[:, 1], clay_height(rest[:, 0], rest[:, 2]) + self.rig.TAIL_HOVER, atol=2e-3)

    def test_all_wound_at_tuck(self):
        self.assertTrue(self.states[228].wound.all())

    def test_free_span_stays_outside_sphere(self):
        for L in np.linspace(0, self.rig.S_total, 25):
            span = self.rig.free_span(L)
            clearance = np.linalg.norm(span.pts - self.rig.S, axis=1) - self.rig.rho_at(L)
            self.assertGreaterEqual(clearance[1:].min(), -1e-9, f"L={L:.2f}")

    # -- lift
    def test_lift_in_unit_range(self):
        for f in range(0, 336, 2):
            lift = self.rig.state(f).lift
            self.assertGreaterEqual(lift.min(), 0.0)
            self.assertLessEqual(lift.max(), 1.0)

    def test_lift_zero_on_clay_one_on_sphere(self):
        for f, st in self.states.items():
            on_clay = st.centre[:, 1] < clay_height(st.centre[:, 0], st.centre[:, 2]) + self.rig.TAIL_HOVER + 1e-6
            if on_clay.any():
                # 1e-4: a point within 1e-6 r of the clay can sit a hair (< 0.001 r) from the contact, where
                # the smoothstep is already a few millionths (M3, f110).
                self.assertLess(st.lift[on_clay].max(), 1e-4, f"frame {f}")
            if st.wound.any():
                self.assertGreater(st.lift[st.wound].min(), 1 - 1e-9, f"frame {f}")

    # -- orientation
    def test_R_is_a_rotation(self):
        for f in range(0, 336, 2):
            R = self.rig.R_of(f)
            np.testing.assert_allclose(R @ R.T, np.eye(3), atol=1e-9)
            self.assertAlmostEqual(np.linalg.det(R), 1.0, places=9)

    def test_contact_constraint_while_winding(self):
        for f in (130, 150, 190, 205, 220, 226):
            st = self.states.get(f) or self.rig.state(f)
            C = self.rig.S + self.rig.rho_at(st.L) * self.rig.n_C
            P = self.rig.S + self.rig.R_of(f) @ self.rig.W(st.L)
            np.testing.assert_allclose(P, C, atol=1e-9)

    def test_seam_level_by_settle_end(self):
        end = self.rig.settle_end
        for f in range(end, 336):
            n = self.rig.R_of(f) @ self.rig.seam_axis_local()
            np.testing.assert_allclose(n, [0, 1, 0], atol=1e-9, err_msg=f"frame {f}")

    def test_settle_has_no_pop(self):
        # The settle starts from the tuck pose and the spin slows monotonically.
        R_tuck = self.rig.R_contact(self.rig.S_total)
        np.testing.assert_allclose(self.rig.R_of(self.rig.settle_start), R_tuck, atol=1e-12)
        steps = []
        for f in range(self.rig.settle_start, self.rig.settle_end, 2):
            dR = self.rig.R_of(f + 2) @ self.rig.R_of(f).T
            steps.append(math.acos(max(-1.0, min(1.0, (np.trace(dR) - 1) / 2))))
        self.assertTrue(all(a >= b - 1e-12 for a, b in zip(steps, steps[1:])), steps)

    def test_world_still_after_settle(self):
        a, b = self.rig.state(252), self.rig.state(335)
        self.assertEqual(a.centre.tobytes(), b.centre.tobytes())
        self.assertEqual(self.rig.dust_positions(252).tobytes(), self.rig.dust_positions(335).tobytes())

    # -- cadence (section 11)
    def test_winding_follows_the_spec_cadence(self):
        """wind.cadence (ones since the M2 motion test) sets L and the ball's turn together."""
        import copy

        self.assertEqual(self.rig.tl.wind_cadence, "ones")
        for f in (151, 191, 205, 227):
            self.assertGreater(self.rig.L_of(f), self.rig.L_of(f - 1), f"frame {f}")
            self.assertGreater(np.abs(self.rig.R_of(f) - self.rig.R_of(f - 1)).max(), 1e-6, f"frame {f}")
        spec = copy.deepcopy(self.spec)
        spec["timeline"]["curves"]["wind"]["cadence"] = "twos"
        rig = StripRig(spec, n_segments=400, dense=20000)
        for f in (121, 151, 191, 205, 227):
            a, b = rig.state(f - 1), rig.state(f)
            self.assertEqual(a.centre.tobytes(), b.centre.tobytes(), f"frame {f}")

    def test_peel_and_tip_breath_stay_on_twos(self):
        for f in (99, 101, 109, 113, 119):
            a, b = self.rig.state(f - 1), self.rig.state(f)
            self.assertEqual(a.centre.tobytes(), b.centre.tobytes(), f"frame {f}")

    def test_settle_is_on_ones(self):
        for f in (229, 235, 245):
            self.assertGreater(np.abs(self.rig.R_of(f) - self.rig.R_of(f - 1)).max(), 1e-6, f"frame {f}")

    def test_dust_drifts_on_ones(self):
        for f in (1, 61, 151, 239):
            free = slice(self.rig.dust_captured, None)
            step = np.abs(self.rig.dust_positions(f)[free] - self.rig.dust_positions(f - 1)[free]).max()
            self.assertGreater(step, 1e-6, f"frame {f}")

    # -- dust
    def test_dust_counts_and_capture(self):
        d = self.spec["timeline"]["curves"]["dust"]
        self.assertEqual(self.rig.dust_count, d["count"])
        self.assertEqual(self.rig.dust_captured, round(d["count"] * d["capturedFraction"]))
        w0, w1 = d["captureWindow"]
        self.assertGreaterEqual(self.rig.dust_tc.min(), w0)
        self.assertLessEqual((self.rig.dust_tc + self.rig.dust_dur).max(), w1 + 1e-9)
        # once captured, a particle sits on the sphere
        pos = self.rig.dust_positions(w1 + 2)[: self.rig.dust_captured]
        r = np.linalg.norm(pos - self.rig.S, axis=1)
        self.assertLess(r.max(), self.rig.rho1 + 0.02)

    def test_nothing_inside_the_ball(self):
        # B2: the winding is around nothing. No dust ever crosses inside the innermost layer.
        for f in range(0, 336, 3):
            d = np.linalg.norm(self.rig.dust_positions(f) - self.rig.S, axis=1)
            self.assertGreater(d.min(), self.rig.rho0, f"frame {f}")

    def test_gathered_dust_comes_from_the_right(self):
        cap = slice(0, self.rig.dust_captured)
        start = self.rig.dust_positions(130)[cap]
        self.assertGreaterEqual((start[:, 0] - self.rig.S[0]).min(), -0.2)

    def test_dust_flight_has_no_pops(self):
        # The two ways a grain can pop: snatched at the start of its capture (outCubic did this: from a
        # 0.01 r/frame drift to 0.7 r/frame in one frame), or a jump in flight (a straight line through the
        # ball, or a chase of the turning ball, did this). Landing joins the ball's own motion and is excluded.
        cap = self.rig.dust_captured
        P = np.stack([self.rig.dust_positions(f)[:cap] for f in range(136, 238)])
        V = np.linalg.norm(np.diff(P, axis=0), axis=2)  # speed over frame f-1 -> f, f = 137..237
        F = np.arange(137, 238)[:, None]
        e_prev = (F - 1 - self.rig.dust_tc) / self.rig.dust_dur
        e_now = (F - self.rig.dust_tc) / self.rig.dust_dur
        first = (e_prev <= 0) & (e_now > 0)  # the first frame of each capture
        flying = (e_prev > 0) & (e_now < 1)
        peak = np.where(flying, V, 0.0).max(axis=0)
        v_first = np.where(first, V, 0.0).max(axis=0)
        ratio = v_first / np.maximum(peak, 1e-9)
        self.assertLess(ratio.max(), 0.2, "capture starts with a snatch (first step near the flight's peak speed)")
        self.assertLess(V[flying].max(), 1.5, "a grain jumps in flight")

    def test_dust_above_clay(self):
        for f in (0, 140, 190, 232, 252):
            self.assertGreater(self.rig.dust_positions(f)[:, 1].min(), 0.0)

    # -- determinism
    def test_frame_n_alone_equals_frame_n_in_sequence(self):
        fresh = StripRig(self.spec).state(228)
        self.assertEqual(fresh.centre.tobytes(), self.states[228].centre.tobytes())

    def test_caches_byte_identical_across_runs(self):
        frames = [0, 114, 150, 228, 252]
        with tempfile.TemporaryDirectory() as tmp:
            paths = []
            for run in range(2):
                rig = StripRig(self.spec)
                data = np.stack([to_blender(rig.sections(rig.state(f)).reshape(-1, 3)) for f in frames])
                p = os.path.join(tmp, f"strip_{run}.pc2")
                write_pc2(p, data)
                paths.append(p)
                dp = os.path.join(tmp, f"dust_{run}.pc2")
                write_pc2(dp, np.stack([to_blender(rig.dust_positions(f)) for f in frames]))
                paths.append(dp)
            for a, b in ((paths[0], paths[2]), (paths[1], paths[3])):
                with open(a, "rb") as fa, open(b, "rb") as fb:
                    self.assertEqual(fa.read(), fb.read())
            back = read_pc2(paths[0])
            self.assertEqual(back.shape, (len(frames), (self.rig.n_segments + 1) * 3, 3))


if __name__ == "__main__":
    unittest.main()
