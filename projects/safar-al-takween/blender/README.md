# EXP 01 · Blender (M0 skeleton, M1 grey-box, M2 caches, M3 look-dev, M4 passes)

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

# M2: bake the motion (numpy only, a few seconds; about 75 MB in cache/), then build the scene
python3 blender/scripts/bake_strip.py                  # -> cache/strip.pc2, strip_L.json, sphere_rotation.json, ember_curve.json; textures/T_trail.png
python3 blender/scripts/bake_dust.py                   # -> cache/dust.pc2, dust_attrs.json
python blender/scripts/build_scene.py --grey           # reads the caches, grey materials (--no-caches builds the M1 scene)

# grey-box stills (of a --grey build) of the built scene at the 12 review frames only (EEVEE, 960x540, about 6 min on 4 CPUs),
# each checked against the maths first (--check-only skips the renders), then the M2 gate numbers and sheet
python blender/scripts/render_greybox.py               # -> review/m2/greybox_f###.png, greybox_report.json
python3 blender/scripts/review_m2.py                   # -> review/m2/m2_gate.json, motion_m2.svg, contact_m2.jpg
node blender/scripts/svg_to_jpg.mjs blender/review/m2/motion_m2.svg

# motion test (an animation render: only with the user's approval). Bake and build each variant from its own
# spec copy (e.g. world.strip.wraps, timeline.curves.wind.cadence) into its own folder, then:
python blender/scripts/render_motion_test.py -- --blend <variant>/exp01.blend --out <variant>/seq --frames 168-240
python3 blender/scripts/compose_motion_test.py --out blender/review/m2/motion_test --variant "A|label|<variant>/seq" ...

# M3: the strip's paint and the bounce pulse (numpy only, about a second each), then the look-dev scene
python3 blender/scripts/paint_strip.py                 # -> textures/T_strip_front.png, T_strip_relief.png, T_strip_paint.json (after bake_strip.py)
python3 blender/scripts/bake_bounce.py                 # -> cache/bounce.json (after paint_strip.py)
python blender/scripts/build_scene.py --lookdev        # M3 materials, white balance, L_bounce and L_clay_fill; 128 samples

# Cycles stills at the 12 review frames only (960x540, 128 samples, CPU: about 25 min on 4 cores), then the sheet
python blender/scripts/render_lookdev.py               # -> review/m3/world_f###.png, volume_f###.png, lookdev_f###.png
python3 blender/scripts/review_m3.py                   # -> review/m3/contact_m3.jpg, bounce_m3.json, bounce_m3.png
#   checks: --lamp-off (the ember alone), --no-strip-bounce (the strip casts no diffuse light), with --prefix

# M4 (approved by the user): every frame's passes, for Remotion's Exp01Kuwwirat. Resumable: finished frames are skipped
python blender/scripts/render_passes.py -- --version v002 --frames 0-335   # -> remotion/public/exp01/blender/v002/{world,volume,ember}/
#   960x540 world and ember, 480x270 volume; 32/16/16 samples; about 23 s a frame on 4 cores (about 2.2 h; a background job stops at 2 h, so run it again to finish)
python3 blender/scripts/export_contour.py --version v002   # -> .../v002/contour/contour_####.json (numpy, about 2 s)
python3 blender/scripts/export_horizon.py --version v002   # -> .../v002/horizon.json (after the passes)
#   v001 is the default version; the film v001 was rendered without --version
```

Paths above are relative to `projects/safar-al-takween/`. `render_greybox.py` renders stills at the review frames only. A full render happens only after the user approves it; the user approved `render_passes.py` at M4. Headless EEVEE needs an EGL driver; on a bare Linux container, Mesa (`libegl1 libegl-mesa0 libgl1-mesa-dri libgbm1`) works on the CPU.

## Files

| File | What it is |
|---|---|
| `BLENDER_VERSION` | The pin: 5.3.x |
| `scripts/spec_io.py` | Loads the spec; the one axis change, spec Y-up → Blender Z-up, `(x, y, z) → (x, −z, y)` |
| `scripts/timeline_math.py` | wind, lamp (with the inCubic dim), flicker, ember: the same numbers as the JS helpers |
| `scripts/camera_math.py` | The camera per frame: centripetal Catmull-Rom path, eases by arc length, quaternion slerp, lens, focus |
| `scripts/strip_math.py` | The wound path, contact and free span, tail (on the word's envelope), reeling, orientation and settle, lift, dust |
| `scripts/cache_io.py` | Deterministic PC2 and JSON writers (used by the bakes and the tests) |
| `scripts/build_scene.py` | The scene (see its docstring for what is built and what is TODO by milestone). M1: the word grid over `world.word.field` with the Displace modifier, the core sphere, the lamp aim and power from the spec |
| `scripts/heightmap_from_mask.py` | Masks → `T_word_height.png` (impressions, soft walls, burrs) and `T_word_envelope.npy` (what the tail lies on) |
| `scripts/bake_strip.py` | The strip cache, its drivers (L, s_lift, peel), the ball's rotation, the seam curve and the trail texture |
| `scripts/bake_dust.py` | The dust cache and per-particle kind, size and rotation |
| `scripts/render_greybox.py` | EEVEE stills of the built scene at the review frames, after checking the evaluated strip, ember and dust against the maths |
| `scripts/review_m1.py` | The M1 contact sheet, the K6 sukūn overlay and the gate numbers (M1's stills came from an earlier render_greybox.py that built the strip per frame) |
| `scripts/review_m2.py` | The M2 gate in numbers: around nothing, seam level, pops and holds, right-to-left travel |
| `scripts/paint_strip.py` | The strip's front: stretches of iron-gall ink and bare paper along s, dry-brushed ends, mistara ruling, a torn deckle (alpha); its relief; the albedo along s |
| `scripts/materials_m3.py` | The Cycles node recipes of §19: clay, strip front and back (the 2D ↔ 3D shader), dust, ember, air |
| `scripts/bounce_math.py`, `scripts/bake_bounce.py` | The bounce pulse per frame (the ball's lit, downward albedo), which drives `L_bounce` |
| `scripts/render_lookdev.py` | Cycles stills at the review frames: `VL_world` and `VL_volume` apart, composited over `VOID` as Remotion will |
| `scripts/review_m3.py` | The M3 sheet and the bounce curve |
| `scripts/render_passes.py` | M4: the world, volume and ember passes of every frame (passes.json), by toggling collections per view layer |
| `scripts/export_contour.py` | M4: the strip's two edges per frame, projected through the camera, faded with lift and hidden behind the ball |
| `scripts/export_horizon.py` | M4: the horizon and the sky's colour per frame, measured off the passes, for Remotion's HorizonLift |
| `scripts/render_motion_test.py` | A low-resolution EEVEE PNG sequence of a frame range (480x270, 4 samples), for judging motion |
| `scripts/compose_motion_test.py` | Variants side by side, labelled, as MP4s, plus a filmstrip of consecutive frames |
| `scripts/review_m0.py`, `scripts/svg_to_jpg.mjs` | The M0 review sheets in `review/` |
| `scripts/tests/` | 50 tests, including the closed ball (no gap between the wraps, each wound edge in its own layer), the bounce bake (current, normalised, pulsing) and the paint matching the strip's length, speed continuity through every camera key, the winding on twos (or on ones when the spec says so), the settle and dust on ones, nothing inside the ball, and no dust pops |

## M0 review sheets

- `review/camera_table.md`: the key frames, the review frames, and the frames either side of each key, followed by findings.
- `review/camera_path.jpg`: top and side views, and height, lens, speed and focus against frame.
- `review/strip_preview.jpg`: the strip, the sukūn ring and the word box, projected through `CAM_main` at the 12 review frames. A wireframe diagram of the maths, not a render.
- `review/build_report.json`: the scene settings as built, and the check of the camera bake against `camera_math.py`.

## M1 review

- `review/m1/contact_m1.jpg`: storyboard panel beside grey-box still, for each review frame.
- `review/m1/k6_overlay.jpg`: f312 and f333, with the sukūn as printed on the clay (cyan) and the sphere centre (magenta).
- `review/m1/m1_gate.json`, `greybox_report.json`: the numbers behind the gate (ART_DIRECTION.md §27, M1 status).

## M3 review

- `review/m3/contact_m3.jpg`: storyboard panel beside the Cycles look-dev still (world and air over `VOID`), for each review frame.
- `review/m3/world_f###.png`, `volume_f###.png`: the two view layers apart, as Remotion will receive them.
- `review/m3/bounce_m3.json`, `bounce_m3.png`: the bounce pulse over B3 in numbers (ART_DIRECTION.md §27, M3 status).
