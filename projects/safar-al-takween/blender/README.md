# EXP 01 · Blender (M0)

Everything here is rebuilt from `../exp01-kuwwirat/spec/`. The scene file is generated and git-ignored.

## Run

```
# tests: plain Python 3 + numpy, no Blender needed
python3 -m unittest discover -s blender/scripts -t blender/scripts

# build the scene (Blender 5.3.x, headless); writes blender/exp01.blend and review/build_report.json
blender -b -P blender/scripts/build_scene.py -- --spec exp01-kuwwirat/spec --out blender/exp01.blend
#   or, with the bpy module (pip install bpy==5.3.1, Python 3.13):
python blender/scripts/build_scene.py --out blender/exp01.blend

# camera table and plots for the M0 gate, then rasterise them (Node + Playwright)
python3 blender/scripts/review_m0.py
node blender/scripts/svg_to_jpg.mjs blender/review/*.svg
```

Paths above are relative to `projects/safar-al-takween/`. Nothing here renders. Stills at the review frames come at M1, and a full render (`-a`) only after the user approves it.

## Files

| File | What it is |
|---|---|
| `BLENDER_VERSION` | The pin: 5.3.x |
| `scripts/spec_io.py` | Loads the spec; the one axis change, spec Y-up → Blender Z-up, `(x, y, z) → (x, −z, y)` |
| `scripts/timeline_math.py` | wind, lamp (with the inCubic dim), flicker, ember: the same numbers as the JS helpers |
| `scripts/camera_math.py` | The camera per frame: centripetal Catmull-Rom path, eases by arc length, quaternion slerp, lens, focus |
| `scripts/strip_math.py` | The wound path, contact and free span, tail, reeling, orientation and settle, lift, dust |
| `scripts/cache_io.py` | Deterministic PC2 and JSON writers (used by the M2 bakes and the tests) |
| `scripts/build_scene.py` | The scene skeleton (see its docstring for what is built and what is TODO by milestone) |
| `scripts/review_m0.py`, `scripts/svg_to_jpg.mjs` | The M0 review sheets in `review/` |
| `scripts/tests/` | 33 tests; one expected failure records the camera speed jumps at f48 and f168 |

## M0 review sheets

- `review/camera_table.md`: the key frames, the review frames, and the frames either side of each key, followed by findings.
- `review/camera_path.jpg`: top and side views, and height, lens, speed and focus against frame.
- `review/strip_preview.jpg`: the strip, the sukūn ring and the word box, projected through `CAM_main` at the 12 review frames. A wireframe diagram of the maths, not a render.
- `review/build_report.json`: the scene settings as built, and the check of the camera bake against `camera_math.py`.
