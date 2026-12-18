# Storyboard — Experiment 01 «عندَما كُوِّرَتْ»

These are tonal sketches drawn procedurally as SVG and exported to JPEG. **They are not frames of the film.** No paid or AI image generation was used.

| Panel | Frame | Beat | Title |
|---|---|---|---|
| P01 | 0 | B0 | The Line — before |
| P02 | 40 | B0 | The Line — a hairline |
| P03 | 72 | B1 | The Terrain — the line opens into a plane |
| P04 | 100 | B1 | The Terrain — the tip breathes |
| P05 | 114 | B2 | Peel-off — the drawing becomes a body |
| P06 | 150 | B2 | The First Turn — a ring around nothing |
| P07 | 190 | B3 | The Gathering — night wound over day |
| P08 | 228 | B3 | The Tuck — the verb completes |
| P09 | 250 | B4 | Sukūn — stillness |
| P10 | 288 | B5 | The Ascent — the land becomes letters |
| P11 | 312 | B5 | The Word — كُوِّرَتْ |
| P12 | 333 | B5 | Dim — the ring of stillness is last |

Other assets:
- `contact-sheet.jpg`
- `palette.jpg`
- `diagrams/timing-score.jpg` (drawn from `../spec/timeline.json` and `../spec/camera.json`)
- `diagrams/pipeline.jpg`
- `typography/sukun-check.jpg`

## Regenerate

```bash
node projects/safar-al-takween/exp01-kuwwirat/storyboard/tools/build-storyboard.js
```

This needs the `playwright` npm package with Chromium. It reads `../spec/palette.json`, `../spec/timeline.json`, `../spec/camera.json`, and the Amiri font in `../../assets/fonts/`. If you change a spec, run it again so the score and panels stay in sync.
