# Integration with collage-broll-explainers

The two skills cooperate through a **shared project folder**, not through each other's code.

## Rules
1. **Never edit, move or overwrite** anything under `.claude/skills/collage-broll-explainers/` (or the
   user-level copy). This skill has its own files only.
2. If that skill is installed (`env-check.sh` reports it), read its SKILL.md to learn its output folders.
   If they differ from the defaults below, record them in `project.json → paths` (e.g.
   `"broll": "collage/out"`) rather than moving files.
3. `mg.mjs init` merges into an existing `project.json`; it never replaces other skills' keys.
4. Both skills read shared inputs from `assets/` (cut-outs, photos, logos), `audio/` and `script.md`.

## Shared layout
| folder | written by | read by |
|---|---|---|
| `script.md` | user | both |
| `assets/cutouts/` | collage skill / user | motion `collage` scenes (`layers[].src`) |
| `broll/` | collage skill | `assemble` (EDL `broll` clips) |
| `audio/vo/`, `audio/music/` | user | both |
| `audio/sfx/` | motion (`make-sfx.sh`) | both |
| `motion/` | motion only | — |
| `edit/edl.json`, `edit/final/` | motion `assemble` (or the editor) | user / NLE |

## Inserting motion scenes between B-roll clips
1. Render each motion scene as its own clip: `mg.mjs render <slug> --formats 16:9` →
   `motion/renders/16x9/<scene-id>.mp4` (same fps/size/audio spec for every clip).
2. Describe the cut in `edit/edl.json`:
```jsonc
{
  "format": "16:9", "fps": 30,
  "clips": [
    {"type": "motion", "scene": "s01-title"},
    {"type": "broll",  "src": "broll/collage-01.mp4", "in": 0, "duration": 4.0, "fadeIn": 0.2},
    {"type": "motion", "scene": "s05-stat"},
    {"type": "broll",  "src": "broll/collage-02.mp4", "duration": 5, "overlay": {"scene": "s15-lower-third", "at": 0.5}},
    {"type": "motion", "scene": "s06-bars", "fadeOut": 0.3, "gain": 1}
  ]
}
```
   - `broll`: `src` (project-relative), `in`, `duration` or `out`, `fadeIn`, `fadeOut`, `gain`.
   - `motion`: `scene` id (must be rendered in that format).
   - `overlay`: an alpha render (`--alpha`, `.mov`) composited over that B-roll clip from `at` seconds.
3. `mg.mjs assemble <slug>` scales/crops every clip to the target format, conforms fps, pixel format and
   audio (adds silence where a clip has none), and concatenates to `edit/final/<slug>_<fmt>.mp4`.
4. For an NLE instead: hand over the per-scene MP4s and alpha MOVs from `motion/renders/` plus
   `renders/manifest.json` (durations, sizes).

`mg.mjs analyze` writes `edit/edl.draft.json` with `broll/TODO.mp4` placeholders where the script is
narrative — those are the slots for collage-broll-explainers.

## Voiceover across the cut
For finished pieces with a single continuous VO, either (a) set `meta.voiceover` and render `--full`, or
(b) assemble picture with per-clip SFX only and lay the VO in the NLE. When rendering single scenes with
`meta.voiceover` set, each clip carries the matching slice of the VO (offset by the scene's start).
