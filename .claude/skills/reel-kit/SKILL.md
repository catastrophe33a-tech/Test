---
name: reel-kit
description: Ready transitions and sound effects for any reel, advert, collage or motion piece. 12 coded transitions between two pictures or clips, each already paired with a sound, and an index of SFX that are free to publish (whoosh, riser, sub drop, glitch, shutter, paper tear, gunshot, shatter and more). Read when a video needs a cut, a transition or sound, or when the owner says "انتقال", "انتقالات", "أصوات", "مؤثرات", "SFX", "صوت طلقة". news-reel, collage and cinetic-studio still build the video; this supplies the parts.
---

# Reel kit

| Folder | What is in it |
|---|---|
| `transitions/snow/` | 12 transitions written from scratch (WebGL). `SnowCut` is a transition with its sound, `SnowTransition` is silent |
| `sfx/` | 48 kHz stereo WAV files. What each one is for: `sounds.md`. Sources and licences: `sfx/CREDITS.md` |
| `scripts/make-sfx.mjs` | Makes the coded sounds again. Edit it to change one, then `node make-sfx.mjs out-dir name` |

## Choosing

1. A cut on the same thought needs no transition. Save them for a change of place, time or subject.
2. Use two or three kinds in one reel at most, and repeat them. A new effect on each cut looks like a template.
3. The move is fast (a tenth to a quarter of a second) and then the picture holds still. The stillness is what makes it land.
4. One main sound for each cut. Leave a silent beat before the biggest one.
5. In news with victims, keep to `hotspots`, `mosaic`, `dust` with a short `hold`, or a plain cut. No shake, streaks, gunshot or shatter.

## Transitions

Frames are at 24 a second. Sounds are set in `transitions/snow/cues.ts`.

| `name` | Frames | What happens | Good for | Its sound |
|---|---|---|---|---|
| `mosaic` | 8 | Breaks into rectangles with thin lines | Two archive photos, maps, documents | `ticks` |
| `hotspots` | 21 | Flash, black, then light grows and reveals | A face or a document, a new chapter | `flash-pop`, `light-bloom` |
| `pixelSorter` | 10 | The picture melts in lines, then black | Memory, loss, a jump in time | `pixel-melt` |
| `stretchWipe` | 12 | Stretches sideways, black, inverts | A jump to another place | `whip` |
| `streakWipe` | 10 | Slanted streaks pull the picture away | Quick lists, travel | `whoosh-short` |
| `fanWipe` | 14 | The new picture opens like a fan | A light, playful reveal | `whoosh-short` |
| `shake` | 45 | Hard zoom, freeze, the new one lands shaking | One big moment in an advert or intro | `whip`, `boom` |
| `dust` | 41 | Darkness, a cloud of powder | Ruins, history, a heavy subject | `whoosh-deep`, `dust-puff` |
| `minimax` | 30 | Zoom, then colours invert and hold | One important word or number | `zap-invert` |
| `oneFramers` | 5 | Odd tilted and inverted frames | Speed inside a montage | `glitch-burst` |
| `ballAction` | 12 | Rows of dots, stretch, invert | Technology, broken signal | `glitch-burst` |
| `trapcode` | 47 | Rays of light from the centre | A logo or a result | `light-streaks` |

### In Remotion

Copy `transitions/snow/` into the project's `src/`, and the sounds you use into `public/sfx/`.

```tsx
import {SnowCut} from './snow';

<Sequence durationInFrames={90}>
  <SnowCut name="mosaic" at={40}
    from={{src: staticFile('a.jpg')}}
    to={{src: staticFile('b.mp4'), type: 'video'}} />
</Sequence>
```

The old picture shows until frame `at`, the new one stays after it. Leave about a second after the cut, because the end of the `Sequence` also cuts the sound. `snowDuration(name, fps)` gives the length in the project's frames.

| Prop | Effect |
|---|---|
| `mono={false}` | Keeps the colours. Without it everything turns black and white |
| `hold={5}` | Shortens the freeze in `shake`, `dust` and `minimax` |
| `hot={[0.6, 0.2]}` | Where the light starts. Without it, the brightest spot |
| `focus` inside `from` or `to` | What stays in view when the picture is cropped, such as `[0.5, 0.3]` |
| `speed={0.5}`, `seed={7}` | Slower, or another variation |
| `volume={0.7}`, `cues={[]}` | Quieter, or silent. `cues` also takes your own list |

Render with WebGL: `npx remotion render --gl=angle`, or `--gl=swangle` on a machine without a graphics card (slow: a 36 s test at 540x960 took 6 minutes, so render stills first).

### In HyperFrames or plain HTML

```sh
npx -y esbuild "SKILL_DIR/transitions/snow/engine.ts" --bundle --format=iife --global-name=Snow --outfile=assets/snow-engine.js
```

```js
const engine = new Snow.SnowEngine(canvas, 1080, 1920);
engine.set(0, oldImage); engine.set(1, newImage);          // after both have loaded
const clock = {t: 0}, draw = () => engine.draw('pixelSorter', Math.floor((clock.t - at) * 24 + 1e-6), {});
tl.to(clock, {t: total, duration: total, ease: 'none', onUpdate: draw}, 0);   // tl is the paused GSAP timeline
```

Add the sound as an `<audio>` element at the times in `cues.ts`.

## Overlays

A transition with `from={null} to={null}` draws only its own marks on black: `trapcode` gives rays, `dust` powder, `mosaic` thin lines. Lay it over the footage with `mixBlendMode: 'screen'`.

## Adding to the kit

- Code written here, or a file whose own page gives a licence that allows sharing it (public domain, CC0, CC BY). This repository is public, so a sound cut from someone's reel stays out.
- For a sound, add one row to `sounds.md` and one to `sfx/CREDITS.md`.
