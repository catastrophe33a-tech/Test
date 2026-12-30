# Sounds

All peak at -3 dB. `v` is a starting volume under a voice; without a voice add about a third. Start a sound so that its peak falls on the frame where the picture changes: a whoosh starts before the cut, a hit starts on it.

## In this kit (`sfx/`)

| File | Length | Peak at | What it is for | `v` |
|---|---|---|---|---|
| `whoosh-short` | 0.42 | 0.19 | A card or word flies in, a quick wipe | 0.5 |
| `whoosh-long` | 1.05 | 0.58 | A camera move, a whole scene sliding | 0.45 |
| `whoosh-deep` | 0.90 | 0.45 | A big or heavy thing passes, dark scenes | 0.5 |
| `whip` | 0.26 | 0.16 | Very fast swipe, the start of a zoom | 0.5 |
| `riser` | 1.80 | end | Tension before a reveal. End it on the cut | 0.4 |
| `suck-in` | 0.84 | end | Reversed swell. End it on the cut or the shot | 0.5 |
| `sub-drop` | 1.50 | 0.02 | The floor falls away: a shock number, a turn in the story | 0.6 |
| `boom` | 2.00 | 0.02 | Title or logo lands, with a tail | 0.6 |
| `hit-dry` | 0.30 | 0.01 | A stamp, a word, a card lands, no tail | 0.5 |
| `glitch-burst` | 0.42 | 0 | Broken signal, odd frames | 0.35 |
| `pixel-melt` | 0.60 | 0.02 | The picture melts or falls apart in digital pieces | 0.45 |
| `ticks` | 0.36 | 0 | Pieces switching, numbers running, fast photos | 0.45 |
| `zap-invert` | 0.65 | 0 | Colours flip, a highlight on one word | 0.4 |
| `light-bloom` | 1.30 | 0.38 | Light opens and reveals | 0.4 |
| `light-streaks` | 2.00 | spread | Rays, sparkle around a logo | 0.4 |
| `shutter` | 0.36 | 0.01 | Photo taken, a photo card appears, a freeze frame | 0.5 |
| `flash-pop` | 0.80 | 0.01 | Old flash bulb, white frame | 0.45 |
| `paper-tear` | 0.62 | 0.37 | Paper rips open, a collage scene changes | 0.5 |
| `dust-puff` | 1.40 | 0.02 | Powder, something falls on earth | 0.5 |
| `gunshot` | 2.10 | 0 | One heavy shot with an echo | 0.7 |
| `rec-gunshot` | 0.50 | 0.01 | Short dry shot, recorded | 0.7 |
| `bullet-by` | 0.50 | 0.17 | The bullet crosses the frame, left to right | 0.5 |
| `pierce` | 0.52 | 0 | It goes through paper, wood or a letter | 0.6 |
| `shatter` | 1.70 | 0 | Glass or letters burst into pieces | 0.55 |
| `debris-fall` | 1.60 | spread | The pieces land | 0.45 |

## Already in the repository, all CC0 (`.claude/skills/brag/assets/sfx/`)

260 short real sounds from Kenney and one keyboard set. Do not copy them here; take them from there. `sfx-analysis.md` beside them says which are harsh.

| Need | Files |
|---|---|
| Card or paper slides, lands, fans out | `casino/card-slide-*`, `card-place-*`, `card-fan-*`, `card-shove-*` |
| Soft landing, safe under a voice | `impact/impactSoft_medium_*`, `interface/drop_*` |
| Real glass, metal, wood, a heavy bell | `impact/impactGlass_*`, `impactMetal_*`, `impactWood_*`, `impactBell_heavy_000` |
| Buttons, switches, mouse | `interface/click_*`, `ui/switch*`, `ui/mouseclick1` |
| Typing | `keyboard/keypress-*.wav`, a different one for each key |

Paper sounds for a collage also come from `.claude/skills/collage/tools/sfx.sh`.

## Sounds that go together

Times are seconds from the moment that matters.

| Moment | Order |
|---|---|
| A shot goes through a word and it bursts | `suck-in` -0.84, silence of 0.05, `gunshot` 0, `bullet-by` 0.05, `pierce` 0.22, `shatter` 0.24, `debris-fall` 0.55 |
| Big reveal | `riser` -1.80, `sub-drop` 0, `light-bloom` 0.05 |
| Archive photo appears | `shutter` 0, `impactSoft_medium_001` 0.10 |
| Newspaper or collage scene | `paper-tear` -0.37, `hit-dry` 0 |
| Shocking number | `ticks` while it runs, `sub-drop` when it stops |
| Logo at the end | `whoosh-long` -0.58, `boom` 0, `light-streaks` 0.10 |

For a stronger break, put `impactGlass_heavy_002` under `shatter` at the same moment.
