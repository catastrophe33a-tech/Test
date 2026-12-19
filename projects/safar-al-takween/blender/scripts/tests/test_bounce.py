"""ART_DIRECTION.md sections 9, 18, 25.5: the bounce pulse that drives L_bounce, and the strip paint it reads."""
import json
import os
import unittest

import numpy as np

from tests import _paths  # noqa: F401
from bake_bounce import per_frame
from bounce_math import bounce
from paint_strip import paint
from spec_io import load_spec
from strip_math import StripRig


class BounceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = load_spec()
        cls.rig = StripRig(cls.spec)
        _, _, cls.paint = paint(cls.spec, cls.rig.S_total)
        cls.b = bounce(cls.spec, cls.rig, cls.paint)
        cls.n = cls.spec["timeline"]["durationInFrames"]
        cls.vals = per_frame(cls.b, cls.n)

    def test_paint_matches_the_strip_length(self):
        # The texture is laid along s: painted for another S_total, its ink lands at the wrong s (M3 found this).
        self.assertAlmostEqual(self.paint["S_total"], self.rig.S_total, places=4)

    def test_paint_is_deterministic(self):
        rgba, relief, meta = paint(self.spec, self.rig.S_total)
        rgba2, relief2, meta2 = paint(self.spec, self.rig.S_total)
        self.assertTrue(np.array_equal(rgba, rgba2) and np.array_equal(relief, relief2))
        self.assertEqual(json.dumps(meta), json.dumps(meta2))

    def test_one_value_per_frame(self):
        self.assertEqual(len(self.vals), self.n)

    def test_zero_before_the_ball(self):
        first = min(int(f) for f in self.b["frames"])
        self.assertTrue(all(v == 0.0 for v in self.vals[:first]))

    def test_normalised_to_b3(self):
        self.assertAlmostEqual(float(np.mean(self.vals[168:229])), 1.0, delta=0.01)

    def test_still_after_the_stillness(self):
        still = self.spec["timeline"]["events"]["stillness"][0]
        self.assertEqual(len(set(self.vals[still:])), 1)

    def test_it_pulses(self):
        # Section 9: days and nights passing the lit side. A flat curve would be no pulse at all.
        self.assertGreater(self.b["B3"]["swing"], 1.0)
        self.assertGreaterEqual(self.b["B3"]["alternations"], 10)

    def test_cache_is_current(self):
        path = os.path.join(_paths.SCRIPTS, "..", "cache", "bounce.json")
        if not os.path.exists(path):
            self.skipTest("cache/bounce.json not baked")
        with open(path, encoding="utf-8") as fh:
            self.assertEqual(json.load(fh)["perFrame"], self.vals)


if __name__ == "__main__":
    unittest.main()
