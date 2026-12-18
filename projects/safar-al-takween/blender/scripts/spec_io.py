"""Spec loading and the one axis conversion between the spec and Blender.

The spec (exp01-kuwwirat/spec/*.json) is Y-up, right-handed, in units of r:
the clay is y = 0, the sukun anchor is the origin, +X runs toward the kaf,
+Z runs from the diacritic band toward the letter bodies.
Blender is Z-up. The mapping (x, y, z)_spec -> (x, -z, y)_blender is a proper
rotation (det = +1), so handedness and camera conventions survive it.
"""
from __future__ import annotations

import json
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_SPEC_DIR = os.path.normpath(os.path.join(HERE, "..", "..", "exp01-kuwwirat", "spec"))

# Rows map spec coordinates to Blender coordinates.
SPEC_TO_BLENDER = np.array([[1.0, 0.0, 0.0], [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]])


def load_spec(spec_dir: str | None = None) -> dict:
    spec_dir = spec_dir or DEFAULT_SPEC_DIR
    out = {}
    for name in ("timeline", "camera", "world", "palette", "passes"):
        with open(os.path.join(spec_dir, f"{name}.json"), encoding="utf-8") as fh:
            out[name] = json.load(fh)
    out["_dir"] = spec_dir
    return out


def to_blender(v) -> np.ndarray:
    """Spec vector(s) (..., 3) -> Blender vector(s). Also right-multiplies rotation matrices' columns."""
    return np.asarray(v, dtype=float) @ SPEC_TO_BLENDER.T


def hex_to_linear(hex_colour: str) -> tuple[float, float, float]:
    """sRGB hex -> linear Rec.709 (the working space), for material and light colours."""
    h = hex_colour.lstrip("#")
    c = np.array([int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)])
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return tuple(float(x) for x in lin)
