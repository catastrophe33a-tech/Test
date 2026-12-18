"""Cache writers. Byte-for-byte deterministic: same input, same bytes."""
from __future__ import annotations

import json
import struct

import numpy as np


def write_pc2(path: str, frames: np.ndarray, start_frame: float = 0.0, sample_rate: float = 1.0) -> None:
    """Point Cache 2 (read by Blender's Mesh Cache modifier). frames: (n_frames, n_points, 3), Blender axes."""
    frames = np.ascontiguousarray(frames, dtype="<f4")
    n_frames, n_points, _ = frames.shape
    with open(path, "wb") as fh:
        fh.write(b"POINTCACHE2\0")
        fh.write(struct.pack("<iiffi", 1, n_points, float(start_frame), float(sample_rate), n_frames))
        fh.write(frames.tobytes())


def read_pc2(path: str) -> np.ndarray:
    with open(path, "rb") as fh:
        head = fh.read(32)
        assert head[:12] == b"POINTCACHE2\0", "not a PC2 file"
        _, n_points, _, _, n_frames = struct.unpack("<iiffi", head[12:32])
        data = np.frombuffer(fh.read(), dtype="<f4")
    return data.reshape(n_frames, n_points, 3)


def write_json(path: str, obj) -> None:
    """Stable JSON: sorted keys, fixed float formatting via round-trip repr, LF newlines."""
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(obj, fh, sort_keys=True, indent=1, ensure_ascii=False)
        fh.write("\n")
