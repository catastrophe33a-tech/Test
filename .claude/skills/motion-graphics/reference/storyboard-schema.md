# Storyboard schema

`motion/storyboard.json` is the single source of truth. Times are **seconds**, positions are
**fractions of the frame** (0–1) unless noted, sizes are **design px** on a 1080-short-side canvas
(they scale automatically to 16:9, 9:16 and 1:1).

```jsonc
{
  "meta": {
    "title": "string",
    "fps": 30,                      // 24/25/30/60
    "format": "16:9",               // default format: "16:9" | "9:16" | "1:1"
    "theme": "editorial-dark",      // editorial-dark | paper-light | explainer-blue
    "direction": "ltr",             // "rtl" for Arabic/Hebrew/Persian/Urdu
    "voiceover": "audio/vo/full.wav",   // optional, project-relative; laid under the full sequence
    "voiceoverGain": 1,
    "music": {"src": "audio/music/bed.mp3", "gain": 0.4, "duckTo": 0.15}   // optional, ducks under VO
  },
  "theme": {"accent": "#e4572e", "fontDisplay": "\"Inter Display\", sans-serif"},  // optional overrides
  "scenes": [ /* Scene */ ]
}
```

## Scene (common fields)

| field | type | notes |
|---|---|---|
| `id` | string | unique, stable; used for file names (`renders/16x9/<id>.mp4`) and the EDL |
| `type` | string | see below |
| `duration` | number | seconds; ≥ VO length + ~0.5 s hold |
| `props` | object | type-specific |
| `transition` | `{type, duration?, direction?}` | into this scene. `fade` `slide` `push` `wipe` `flash` `paper` `none`; direction `from-left/right/top/bottom`; default 0.5 s |
| `camera` | `{from, to, ease?, drift?}` | `{x, y, scale, rotate}`; x/y are fractions of frame (0.03 = 3% pan); `drift` 0–1 handheld float |
| `sfx` | `[{at, src, gain?}]` | `src` = kit name (`whoosh` `swoosh-down` `pop` `click` `tick` `impact` `riser` `type` `paper`) or project file |
| `vo` | string | the narration covered by this scene (timing checks, storyboard sheet) |
| `notes` | string | editor notes; shown in the sheet |
| `background` | string | `theme` (default) · `paper` · `transparent` · any CSS colour |
| `overrides` | `{"9:16": {...}, "1:1": {...}}` | shallow-merged into `props` for that format |
| `previewAt` | number | seconds into the scene used for the preview still |

Eases (`camera.ease`, `map.ease`): `editorial` (default) `outExpo` `outQuint` `outQuart` `outCubic`
`inOutCubic` `inOutExpo` `inOutSine` `outBack` `snap` `linear`.

## Types

### title
`kicker`, `title` (string with `\n` or array of lines, ≤26 chars/line), `subtitle`, `letterbox` (bool),
`serif` (bool), `align` (`left`|`center`), `size` (default 150 landscape / 120 portrait), `ruleWidth` (% of width).

### section
`number` ("01"), `label` ("Chapter"), `title`.

### kinetic
`words: [{text, at, emphasis?, color?}]` **or** `text` + `start` + `wps` (auto timing; wrap words in `*` for emphasis).
`style`: `rise` (default) `pop` `slide` `mask` `typewriter` `blur` `stomp`. `size`, `weight`, `font`
(`display` `body` `serif` `mono`), `align`, `uppercase`, `wordDur`, `valign` (`center`|`flex-start`|`flex-end`), `exit: false` to hold to the cut.

### stat
`value`, `from` (0), `decimals`, `prefix`, `suffix`, `locale` (`en-US`; `ar-EG` gives Arabic-Indic digits),
`label`, `caption`, `delta` (+/−, coloured), `deltaSuffix` ("%"), `deltaLabel`, `countAt`, `countDur`, `size`, `color`, `source`.

### bar-chart
`data: [{label, value, highlight?, color?}]`, `title`, `subtitle`, `unit`, `prefix`, `decimals`, `max`,
`sort` (desc), `start` (0.5), `stagger` (0.12), `barDur` (1.0), `barColor`, `source`. Up to ~8 bars (9:16: ~10).

### line-chart
`series: [{name, points: [[x, y], …], color?, area?}]`, `title`, `subtitle`, `unit`, `xMin/xMax/yMin/yMax`,
`xTicks`, `yTicks`, `yDecimals`, `drawAt` (0.6), `drawDur` (2.4), `annotations: [{x, label, y?}]` (pop when the line reaches x), `source`.

### map
`from`, `to`: `{center: [lon, lat], zoom}` (zoom 1 ≈ whole world in width) **or** `{focus: ["Chile", …], zoom?}`
(fits the countries' mainland). `projection`: `mercator` (default) | `naturalEarth`. `detail`: `50m` (default) | `110m` (faster).
`moveAt`, `moveDur`, `ease`, `dimOthers`, `graticule` (true), `landColor`, `ocean`.
`highlight: [{country, color?, at?, label?, labelAt?: [lon, lat]}]` (label `""` hides it).
`pins: [{lon, lat, label?, at?, color?}]` (pulsing). `arrows: [{from: [lon, lat], to: [lon, lat], label?, at?, color?, bend?, dashed?}]`.
`title`, `subtitle`. Country names: Natural Earth names or ISO 3166 numeric id ("076"); aliases USA, UK, DRC, UAE, …

### collage
`layers: [CutoutLayer]`, `headline`, `headlineAt`, `headlineBg`, `headlineColor`, `parallax` (0.05 = 5% travel),
`paperBackground` (true), `backgroundColor`.
CutoutLayer: `src` (project-relative image) **or** `color` (+ `text`, `textColor`, `font`) for paper strips;
`x`, `y` (centre), `w` (fraction of width), `aspect` (w/h), `rotate` (deg), `depth` 0–1 (parallax + shadow),
`at`, `enter` (`drop` `slide-left` `slide-right` `slide-up` `pop` `fade` `stamp`), `tear` (px, 0 = clean),
`border` (px white photo border), `fit` (`cover` | `contain` for transparent PNG/SVG cut-outs), `mono`, `halftone`, `tape`, `blend`.
Per-format geometry: put `"9:16": {"x": …, "y": …, "w": …}` inside the layer.

### timeline
`events: [{date, label, highlight?}]`, `title`, `subtitle`, `start` (0.6), `per` (0.7 s per event).
Horizontal in 16:9 and 1:1, vertical in 9:16; mirrored for RTL.

### diagram
`nodes: [{id, label, sub?, x, y, at?, accent?}]`, `edges: [{from, to, label?, at?, dashed?, bend?}]`, `title`,
`nodeWidth` (320), `nodeHeight` (120), `autoRotate` (true: portrait rotates a landscape layout 90°).

### quote
`text`, `highlight: ["word", …]`, `highlightAt`, `attribution`.

### document
`header`, `paragraphs: []`, `highlights: [{text, at}]` (exact substring), `zoom: {at, dur, scale}`.

### lower-third
`name`, `role`. Use `"background": "transparent"` and render with `--alpha` for overlay.
