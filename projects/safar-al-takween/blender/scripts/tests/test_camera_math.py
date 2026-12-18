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

    @unittest.expectedFailure
    def test_speed_is_continuous_through_keys(self):
        """KNOWN BLOCKOUT ISSUE, to be fixed at M1 by retuning camera.json eases.

        The 'editorial' ease, cubic-bezier(0.2, 0.8, 0.2, 1), leaves its first key at four times the
        segment's mean speed, while the segment before it ends slow. At K1 (f48) and K3 (f168) the
        camera's speed and zoom rate therefore jump in one frame: a jolt in a single continuous take.
        When this test starts passing, remove expectedFailure.
        """
        P = np.array([c.position for c in self.bake])
        lens = np.array([c.lens_mm for c in self.bake])
        for k in self.spec["camera"]["keys"][1:-1]:
            f = k["frame"]
            for series in (P, lens[:, None]):
                before = np.linalg.norm(series[f] - series[f - 1])
                after = np.linalg.norm(series[f + 1] - series[f])
                if max(before, after) > 1e-3:
                    ratio = after / max(before, 1e-9)
                    self.assertTrue(0.5 <= ratio <= 2.0, f"{k['id']} f{f}: step {before:.4f} -> {after:.4f}")

    def test_focus_positive_and_continuous(self):
        fd = np.array([c.focus_distance for c in self.bake])
        self.assertGreater(fd.min(), 1.0)
        self.assertLess(np.abs(np.diff(fd)).max(), 5.0)  # follows the crane


if __name__ == "__main__":
    unittest.main()
