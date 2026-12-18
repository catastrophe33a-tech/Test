# EXP 01 · Blender (M0 skeleton, M1 grey-box)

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

# M1: the word relief (run before build_scene.py; about a minute, about 120 MB in textures/)
node exp01-kuwwirat/tools/make_word_mask.js          # Chromium + Amiri -> textures/mask_*.raw, word_mask.json
python3 blender/scripts/heightmap_from_mask.py         # -> T_word_height.png (16-bit) + .json, T_word_envelope.npy

# M1: grey-box stills at the 12 review frames only (EEVEE, 960x540, about 5 min on 4 CPUs), then the sheet
python blender/scripts/render_greybox.py               # -> review/m1/greybox_f###.png, greybox_report.json
python3 blender/scripts/review_m1.py                   # -> review/m1/contact_m1.jpg, k6_overlay.jpg, m1_gate.json
```

Paths above are relative to `projects/safar-al-takween/`. `render_greybox.py` renders stills at the review frames only. A full render (`-a`) happens only after the user approves it. Headless EEVEE needs an EGL driver; on a bare Linux container, Mesa (`libegl1 libegl-mesa0 libgl1-mesa-dri libgbm1`) works on the CPU.

## Files

| File | What it is |
|---|---|
| `BLENDER_VERSION` | The pin: 5.3.x |
| `scripts/spec_io.py` | Loads the spec; the one axis change, spec Y-up → Blender Z-up, `(x, y, z) → (x, −z, y)` |
| `scripts/timeline_math.py` | wind, lamp (with the inCubic dim), flicker, ember: the same numbers as the JS helpers |
| `scripts/camera_math.py` | The camera per frame: centripetal Catmull-Rom path, eases by arc length, quaternion slerp, lens, focus |
| `scripts/strip_math.py` | The wound path, contact and free span, tail (on the word's envelope), reeling, orientation and settle, lift, dust |
| `scripts/cache_io.py` | Deterministic PC2 and JSON writers (used by the M2 bakes and the tests) |
| `scripts/build_scene.py` | The scene (see its docstring for what is built and what is TODO by milestone). M1: the word grid over `world.word.field` with the Displace modifier, the core sphere, the lamp aim and power from the spec |
| `scripts/heightmap_from_mask.py` | Masks → `T_word_height.png` (impressions, soft walls, burrs) and `T_word_envelope.npy` (what the tail lies on) |
| `scripts/render_greybox.py` | M1 stills: adds the strip (from `strip_math`), the core sphere and the ember seam per frame, renders EEVEE |
| `scripts/review_m1.py` | The M1 contact sheet, the K6 sukūn overlay and the gate numbers |
| `scripts/review_m0.py`, `scripts/svg_to_jpg.mjs` | The M0 review sheets in `review/` |
| `scripts/tests/` | 33 tests, including speed continuity through every camera key |

## M0 review sheets

- `review/camera_table.md`: the key frames, the review frames, and the frames either side of each key, followed by findings.
- `review/camera_path.jpg`: top and side views, and height, lens, speed and focus against frame.
- `review/strip_preview.jpg`: the strip, the sukūn ring and the word box, projected through `CAM_main` at the 12 review frames. A wireframe diagram of the maths, not a render.
- `review/build_report.json`: the scene settings as built, and the check of the camera bake against `camera_math.py`.

## M1 review

- `review/m1/contact_m1.jpg`: storyboard panel beside grey-box still, for each review frame.
- `review/m1/k6_overlay.jpg`: f312 and f333, with the sukūn as printed on the clay (cyan) and the sphere centre (magenta).
- `review/m1/m1_gate.json`, `greybox_report.json`: the numbers behind the gate (ART_DIRECTION.md §27, M1 status).
