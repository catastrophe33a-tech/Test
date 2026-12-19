"""v002 (world.strip.widthNote): the wound strip closes the ball, and on the ball its section nests in its layer."""
import unittest

import numpy as np

from tests import _paths  # noqa: F401
from spec_io import load_spec
from strip_math import StripRig


class ClosedBallTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = load_spec()
        cls.rig = StripRig(cls.spec)

    def test_wraps_leave_no_gap(self):
        # Every direction from S lies within half a width of the wound centreline (at that layer's radius).
        rig = self.rig
        s = np.linspace(0.0, rig.S_total, 30000)
        W = rig.W(s)
        rho = np.linalg.norm(W, axis=1)
        c = W / rho[:, None]
        d = np.random.default_rng(1).normal(size=(4000, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        best = np.full(len(d), -1.0)
        brho = np.zeros(len(d))
        for i in range(0, len(c), 3000):
            dots = d @ c[i : i + 3000].T
            j = dots.argmax(1)
            m = dots[np.arange(len(d)), j]
            upd = m > best
            best[upd], brho[upd] = m[upd], rho[i : i + 3000][j[upd]]
        open_frac = np.mean(np.arccos(np.clip(best, -1, 1)) > (rig.width / 2) / brho)
        self.assertLess(open_frac, 0.005)

    def test_wound_edges_stay_in_their_layer(self):
        # Fully on the ball, each edge sits at its centre's radius plus the cup: never through the layers above.
        rig = self.rig
        for f in (190, 228, 252, 335):
            st = rig.state(f)
            sec = rig.sections(st)
            r = np.linalg.norm(sec - rig.S, axis=2)
            deep = st.wound & (st.depth >= rig.SECTION_BEND) if f < rig.tuck else st.wound
            for col in (0, 2):
                np.testing.assert_allclose(r[deep, col], r[deep, 1] + rig.cup, atol=1e-9)


if __name__ == "__main__":
    unittest.main()
