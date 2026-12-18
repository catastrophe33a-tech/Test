import unittest

import numpy as np

from tests import _paths  # noqa: F401
from camera_math import CameraRig
from spec_io import load_spec


class CameraTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        sp = load_spec()
        cls.spec = sp
        cls.rig = CameraRig(sp["camera"], sp["timeline"], sp["world"])
        cls.bake = cls.rig.bake()

    def test_one_sample_per_frame(self):
        self.assertEqual([c.frame for c in self.bake], list(range(336)))

    def test_hits_every_key(self):
        drift0, drift1 = self.spec["camera"]["microDrift"]["frames"]
        for k in self.spec["camera"]["keys"]:
            c = self.bake[k["frame"]]
            tol = 0.004 if drift0 <= k["frame"] <= drift1 else 1e-9
            np.testing.assert_allclose(c.position, k["position"], atol=tol, err_msg=k["id"])
            self.assertAlmostEqual(c.lens_mm, k["lensMm"], places=9, msg=k["id"])
            fwd = np.array(k["target"], float) - np.array(k["position"], float)
            fwd /= np.linalg.norm(fwd)
            np.testing.assert_allclose(c.forward, fwd, atol=1e-9, err_msg=k["id"])

    def test_final_view_is_straight_down_with_up_minus_z(self):
        c = self.bake[-1]
        np.testing.assert_allclose(c.forward, [0, -1, 0], atol=1e-9)
        np.testing.assert_allclose(c.up, [0, 0, -1], atol=1e-9)

    def test_rotations_are_orthonormal(self):
        for c in self.bake:
            np.testing.assert_allclose(c.rotation.T @ c.rotation, np.eye(3), atol=1e-9)
            self.assertAlmostEqual(np.linalg.det(c.rotation), 1.0, places=9)

    def test_camera_stays_above_clay(self):
        self.assertGreater(min(c.position[1] for c in self.bake), 0.5)

    def test_no_position_or_lens_jumps(self):
        # C0: nothing teleports between frames. The crane is the fastest move (about 4.3 r per frame).
        P = np.array([c.position for c in self.bake])
        self.assertLess(np.linalg.norm(np.diff(P, axis=0), axis=1).max(), 5.0)
        lens = np.array([c.lens_mm for c in self.bake])
        self.assertLess(np.abs(np.diff(lens)).max(), 5.0)

    def test_speed_is_continuous_through_keys(self):
        """No jolt at a key: the change in speed (and zoom rate) across each key is no larger than the
        frame-to-frame changes just before and after it. The M0 'editorial' ease failed this by about
        10x at K1 (f48) and K3 (f168); the 'dolly' and 'settle' eases pass."""
        P = np.array([c.position for c in self.bake])
        lens = np.array([c.lens_mm for c in self.bake])
        for series, floor, unit in ((P, 0.01, "r/f"), (lens[:, None], 0.1, "mm/f")):
            v = np.r_[0.0, np.linalg.norm(np.diff(series, axis=0), axis=1)]  # v[f]: step arriving at frame f
            for k in self.spec["camera"]["keys"][1:-1]:
                f = k["frame"]
                across = abs(v[f + 1] - v[f])
                neigh = [abs(v[g + 1] - v[g]) for g in list(range(f - 6, f)) + list(range(f + 1, f + 7))]
                self.assertLessEqual(across, max(floor, 1.5 * max(neigh)),
                                     f"{k['id']} f{f}: {v[f]:.4f} -> {v[f + 1]:.4f} {unit}")

    def test_focus_positive_and_continuous(self):
        fd = np.array([c.focus_distance for c in self.bake])
        self.assertGreater(fd.min(), 1.0)
        self.assertLess(np.abs(np.diff(fd)).max(), 5.0)  # follows the crane


if __name__ == "__main__":
    unittest.main()
