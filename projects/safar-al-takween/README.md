# Safar Al-Takween

Experimental mixed-media poetry film based on the poem *Safar Al-Takween* by Abdulrazzaq Abdulwahid.
This folder is self-contained. It does not touch the Archive Desk app at the repository root.

## Experiments

| Experiment | Line | Status |
|---|---|---|
| [`exp01-kuwwirat/`](exp01-kuwwirat/ART_DIRECTION.md) | «عندَما كُوِّرَتْ» | Pre-production: art direction v2, storyboard and specs complete. M0 built: the animatic in `remotion/`, plus the Blender skeleton, the maths and the tests in `blender/`. M1 built: the word pressed into the clay, and grey-box EEVEE stills at the 12 review frames (`blender/review/m1/`). M2 built: the strip, the ball's turn, the seam and the dust baked to caches, read by the scene, and checked at the 12 review frames (`blender/review/m2/`). M3 built: the Cycles materials, the air, the ember on the seam, the bounce pulse and a clay fill, as look-dev stills at the 12 review frames (`blender/review/m3/`). M4 and M5 built, at the user's approval: every frame's Blender passes, the Remotion assembly (`Exp01Kuwwirat`), and the film v001, 14 s at 1920x1080 ([`exp01-kuwwirat/film/exp01_kuwwirat_v001.mp4`](exp01-kuwwirat/film/exp01_kuwwirat_v001.mp4)). v002, at the user's request, fixes the five open look items ([`exp01_kuwwirat_v002.mp4`](exp01-kuwwirat/film/exp01_kuwwirat_v002.mp4)). |

## Layout

- `assets/fonts/`: Amiri (OFL), the prototype typeface for the impressed word.
- `exp01-kuwwirat/ART_DIRECTION.md`: the full visual specification and the implementation requirements for Blender and Remotion.
- `exp01-kuwwirat/spec/`: the JSON specs that Blender and Remotion both read (timing, camera, world, palette, passes).
- `exp01-kuwwirat/storyboard/`: panels, contact sheet, diagrams, and the generator script.
- `remotion/`: the Remotion project. At M0 it holds `Exp01Animatic`, the timing animatic (see below).
- `blender/`: `build_scene.py`, the camera and strip maths with tests, the word height map, the motion bakes, and the reviews: M0 camera in `blender/review/`, M1 grey-box in `blender/review/m1/`, M2 motion in `blender/review/m2/`, M3 look-dev in `blender/review/m3/`. See `blender/README.md`.

## Opening the animatic (M0)

```
cd projects/safar-al-takween/remotion
npm install
npm run studio          # opens Remotion Studio; pick Exp01Animatic
npm run stills:review   # optional: one PNG per storyboard panel frame into out/stills/
```

Each storyboard panel is held from its frame until the next one, over the exact 336 frames (14 s at 24 fps). The HUD shows the panel, the beat and its ḥaraka, the frame and time, and the curves read from `spec/timeline.json` and `spec/camera.json`: wind w(f) on twos, lamp, ember and lens. Props: `showHud`, `showNotes`, and `dissolveFrames` (0 = hard cuts).

## Rendering policy

Neither the film nor any full sequence is rendered without the user's explicit approval. Before then, only review stills at the listed frames are allowed. The user approved the EXP 01 film v001 at M5 and asked for v002; a new version needs a new approval.

To render it again: `blender/scripts/render_passes.py`, `export_contour.py` and `export_horizon.py` (see `blender/README.md`), then `cd remotion && npm run render:exp01`.
