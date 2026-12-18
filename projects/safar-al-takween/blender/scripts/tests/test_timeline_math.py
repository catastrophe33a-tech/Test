"""Timeline curves must match the JavaScript helpers used by the storyboard and Remotion."""
import copy
import unittest

from tests import _paths  # noqa: F401
from spec_io import load_spec
from timeline_math import Timeline, on_twos

# Computed with the monotone() of exp01-kuwwirat/storyboard/tools/build-storyboard.js
# (identical to remotion/src/lib/curves.ts). Wind is sampled on twos, as in both.
JS_WIND = {0: 0, 120: 0, 136: 0.021196378600823046, 150: 0.06, 160: 0.1018131453302283, 178: 0.23747988226241423,
           190: 0.38, 198: 0.5000012268821304, 205: 0.6027297141468893, 214: 0.7945464879080805, 220: 0.9,
           224: 0.9646786202704756, 228: 1, 300: 1}
JS_LAMP = {0: 0.35, 30: 0.4792808219178082, 60: 0.6, 100: 0.719744521477296, 140: 0.85, 150: 0.9107642528808382,
           168: 1, 250: 1, 323: 1}


class TimelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tl = Timeline(load_spec()["timeline"])

    def test_wind_matches_js(self):
        # The JS values are the animatic's wind(onTwos(f)): compare the same curve at the same frames.
        for f, v in JS_WIND.items():
            self.assertAlmostEqual(self.tl._wind(on_twos(f)), v, places=12, msg=f"wind({f})")

    def test_wind_follows_its_cadence(self):
        self.assertEqual(self.tl.wind_cadence, "ones")
        for f in range(0, 336):
            self.assertEqual(self.tl.wind(f), self.tl._wind(f))
        spec = copy.deepcopy(load_spec()["timeline"])
        spec["curves"]["wind"]["cadence"] = "twos"
        twos = Timeline(spec)
        for f in range(0, 335, 2):
            self.assertEqual(twos.wind(f), twos.wind(f + 1))

    def test_lamp_matches_js_before_dim(self):
        for f, v in JS_LAMP.items():
            self.assertAlmostEqual(self.tl.lamp(f), v, places=12, msg=f"lamp({f})")

    def test_lamp_dim_is_in_cubic(self):
        self.assertAlmostEqual(self.tl.lamp(329), 1 - 0.5**3, places=12)
        self.assertEqual(self.tl.lamp(335), 0.0)

    def test_flicker_bounded_and_on_twos(self):
        amp = self.tl.flicker_spec["amplitude"]
        for f in range(336):
            v = self.tl.flicker(f)
            self.assertLessEqual(abs(v - 1), amp + 1e-12)
            self.assertEqual(v, self.tl.flicker(f - f % 2))

    def test_ember(self):
        self.assertEqual(self.tl.ember(227), 0.0)
        self.assertAlmostEqual(self.tl.ember(232), 0.5)
        self.assertAlmostEqual(self.tl.ember(236), 1.0)
        self.assertEqual(self.tl.ember(335), 0.0)


if __name__ == "__main__":
    unittest.main()
