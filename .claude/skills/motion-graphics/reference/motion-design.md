# Motion design rules of thumb

These defaults are baked into the templates; follow them when writing storyboards or new scenes.

## Timing
- **Read time**: on-screen text needs ~0.3 s per word + 1 s, measured from when it finishes animating.
  A stat or headline must hold ≥1.5 s after it lands.
- **VO pacing**: 140–160 wpm English (≈2.5 words/s); Arabic narration is usually a little slower — measure
  real VO when it exists. A scene is never shorter than its VO line.
- **Entrances** 0.4–0.9 s, **exits** 0.3–0.5 s (exits faster than entrances). Stagger related elements by
  0.08–0.15 s; more than 0.25 s feels slow.
- **Transitions** 0.3–0.6 s. Use cuts/fades for most changes; wipes for chapter breaks; `flash` only on a
  reveal or impact; `paper` into and out of collage.
- **SFX** land on the frame motion lands, not when it starts (except whooshes, which lead by ~0.1 s).
  Keep SFX gain 0.3–0.6 under VO; never more than one prominent hit per second.

## Easing
- `editorial` (default, cubic-bezier .2,.8,.2,1): confident deceleration for type and UI.
- `outExpo`: fast reveals (masks, bars, counters).
- `inOutCubic` / `inOutSine`: camera moves, map flights, line drawing — anything that travels.
- `outBack`: small pops (pins, nodes, stickers); never on large type or the camera.
- `linear`: only for progress bars, parallax and continuous drift.

## Layout
- Safe areas are built in (`useLayout`): 6%/8% landscape; 7% sides, 12% top and 18% bottom in 9:16 to
  stay clear of platform UI.
- One idea per scene. Max ~12 words for kinetic type in 9:16, ~18 in 16:9.
- Charts: ≤ 8 bars, ≤ 3 lines, always a unit and a source. Highlight the one thing the VO talks about;
  everything else goes muted.
- Maps: start wide enough for orientation, then fly in; label only what the VO names; ≤ 3 arrows.
- Type: display weight 800–900 for headlines, body 500–700; tracking −0.02 to −0.035 em on big type;
  mono, uppercase, wide tracking for kickers and sources.
- Contrast: text on photos/collage always sits on a solid strip or shadow; check every format's contact sheet.

## Camera, parallax, depth
- Camera push-ins of 3–8% over a scene feel cinematic; more feels like a zoom effect.
- Parallax: background depth 0.1–0.3, mid 0.5, foreground 0.8–1.0. Travel 3–6% of frame width.
- `drift` 0.3–0.6 adds life to static collage; 0 for charts (data must stay still while being read).

## Editorial integrity (political / documentary work)
- Never invent or "round up" data to fit an animation. Keep the source file in `data/` and the source on screen.
- Axes start at zero for bar charts. Line charts may zoom the y-axis but must label it.
- Quotes are verbatim, attributed and dated; mark paraphrases as such.
- Disputed borders/territories: say "illustrative" on screen or follow the user's editorial policy.
- Synthetic or illustrative visuals must be labelled as such.
