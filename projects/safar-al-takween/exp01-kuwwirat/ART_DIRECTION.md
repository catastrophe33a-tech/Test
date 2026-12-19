# SAFAR AL-TAKWEEN — Visual Experiment 01

## «عندَما كُوِّرَتْ» — *ʿindamā kuwwirat* — "When it was wound into a sphere"

| | |
|---|---|
| **Document** | Art direction, storyboard, visual specification, and implementation requirements for Blender and Remotion |
| **Version** | v2, 2026-12-18. Supersedes v1, which used a Three.js-only plan. |
| **Poem** | *Safar Al-Takween*, by Abdulrazzaq Abdulwahid |
| **Scope** | This one line only. One continuous shot of about 14 s, with no voice and no music. |
| **Status** | Pre-production. **Nothing is built or rendered.** The storyboard panels are tonal sketches drawn as SVG, not frames of the film. |
| **Readers** | The director (Parts I–III), and the Blender and Remotion implementers (Parts IV–V). Part VI is the verification. |

**Supporting files** (all paths are relative to this document):

| File | What it is |
|---|---|
| `storyboard/contact-sheet.jpg` | All 12 panels with frame, time, beat, and notes |
| `storyboard/panels/P01_f000.jpg` … `P12_f333.jpg` (and `.svg`) | Key panels at the review frames |
| `storyboard/diagrams/timing-score.jpg` | Winding, lamp, ember, and lens curves on a single time axis |
| `storyboard/diagrams/pipeline.jpg` | The work split between Blender and Remotion, and the handoff |
| `storyboard/palette.jpg` | The palette tokens |
| `storyboard/typography/sukun-check.jpg` | Proof that the sukūn is a ring, and why that matters |
| `storyboard/tools/build-storyboard.js` | Regenerates every image above from the spec files |
| `spec/timeline.json` | Beats, events, and curves: **the single source of truth for timing** |
| `spec/camera.json` | Camera keys, lenses, crane path, and focus |
| `spec/world.json` | Geometry, word measurements, strip, lamp, clay, and volume |
| `spec/palette.json` | Colour tokens |
| `spec/passes.json` | The per-frame handoff contract from Blender to Remotion |

![Contact sheet](storyboard/contact-sheet.jpg)

---

## Contents

**Part I: Vision**
1. [Reading the line](#1-reading-the-line)
2. [The concept: From Line to Point](#2-the-concept-from-line-to-point)
3. [The ḥarakāt score](#3-the-ḥarakāt-score)
4. [The emotional curve](#4-the-emotional-curve)
5. [The four dimensional transitions](#5-the-four-dimensional-transitions)

**Part II: Visual identity, "Ṭīn wa Qirṭās"**
6. [The laws](#6-the-laws)
7. [Materials](#7-materials) · 8. [Palette](#8-palette) · 9. [Light](#9-light) · 10. [Camera language](#10-camera-language) · 11. [Motion language](#11-motion-language) · 12. [Typography](#12-typography) · 13. [Image surface](#13-image-surface) · 14. [References and anti-references](#14-references-and-anti-references)

**Part III: Storyboard**
15. [Shot cards B0–B5](#15-shot-cards)

**Part IV: Technical specification**
16. [Timing](#16-timing) · 17. [Camera](#17-camera) · 18. [Lighting](#18-lighting) · 19. [Materials and shaders](#19-materials-and-shaders) · 20. [Geometry and motion systems](#20-geometry-and-motion-systems) · 21. [Assets and production techniques](#21-assets-and-production-techniques)

**Part V: Implementation**
22. [Repository findings](#22-repository-findings) · 23. [Pipeline and why it is split](#23-pipeline-and-why-it-is-split) · 24. [Project structure](#24-project-structure) · 25. [Blender requirements](#25-blender-requirements) · 26. [Remotion requirements](#26-remotion-requirements) · 27. [Milestones and approval gates](#27-milestones-and-approval-gates)

**Part VI: Verification**
28. [Audit against the four checks](#28-audit-against-the-four-checks) · 29. [What changed from v1](#29-what-changed-from-v1) · 30. [Acceptance criteria](#30-acceptance-criteria) · 31. [Open decisions](#31-open-decisions)

---

# PART I: VISION

## 1. Reading the line

The line is two words, and each one carries meaning the image has to honour.

**كُوِّرَتْ: a verb of winding.** The root *k-w-r* first means *to wind*, as when a turban is wound around the head (كوّر العمامة). A sphere in this sense is not carved, cast, or inflated. It comes into being when something long is wrapped around itself until it closes. **The sphere is wound, not assembled.**

**The echo.** An Arabic listener hears two Qur'anic uses of this verb: *إِذَا الشَّمْسُ كُوِّرَتْ* (81:1), the sun wound up and folded away, an ending; and *يُكَوِّرُ اللَّيْلَ عَلَى النَّهَارِ* (39:5), night wound over day. A poem called *The Journey of Genesis* takes a verb of ending and uses it for a beginning. We honour that with restraint. **No scripture appears on screen.** The second echo becomes material instead: the strip has a night face of ink and a day face of bare paper, so the sphere is **night wound over day**.

**The passive voice.** *Kuwwirat* means "it was wound". Someone wound it, but they are never named. **No hand, figure, or visible force is ever shown.**

**The unnamed subject.** The verb is feminine, but we never learn what *she* is: sun, earth, soul, or the poem itself. **The image never answers that.** The sphere has no continents, craters, or face.

**عندما: "when".** This is a subordinate clause that has not finished: a held breath, waiting for the next line. **The shot ends in suspension, not conclusion.**

**The final mark.** In the fully vocalised word, the last letter (*tāʾ*) carries a **sukūn** (ـْ). The sukūn is a small **hollow ring**, and its name means *stillness* or *silence*. The word itself ends in a ring that means stillness. That is the key to the shot.

## 2. The concept: From Line to Point

> A thin line of light lies in darkness. It is the edge of a paper strip resting on an unfamiliar terrain. The strip lifts, winds itself around nothing, and draws night over day until a sphere exists. The sphere goes still, and its closing seam settles into a horizon of ember light. The camera rises. The terrain turns out to be a single word pressed into clay, and the horizon of light turns out to be a ring: the **sukūn** of **كُوِّرَتْ**.

The shot is one unbroken camera move through every dimension:

| Phase | Dimension | We see | It means |
|---|---|---|---|
| Void | **1D: line** | An edge-on hairline of lit paper | The undefined state; a possibility |
| Terrain | **2D: plane** | A flat, *drawn* strip lying on the ground | Writing and design, still lying on the page |
| Winding | **2D → 3D** | The strip leaves the ground and gains a body | *Takwīr*, formation |
| Sukūn | **3D: volume** | A complete, still sphere | Being |
| Reveal | **0D: point** | From above, the sphere is a vowel mark | The cosmos was a word; creation was one diacritic |

**Three rhymes hold the shot together.** Each pair is the same visual idea, seen twice:

1. **The hairline of B0 ↔ the ember horizon of B4.** A line of light in the void becomes a line of light across the sphere.
2. **The first ring of B2 ↔ the last ring of B5.** The strip's first wrap is a ring around nothing. The last image is a ring of light around darkness. Creation begins and ends as a ring.
3. **The ḍamma ↔ the sukūn.** The strip's path begins at the word's first vowel and ends at its last.

The central visual sentence of the film is: **a line seen from the side is a circle seen from above.** The ember seam is one object. From the side it is a horizon, and from above it is the sukūn. The camera's ascent is what turns one into the other.

## 3. The ḥarakāt score

In Arabic, the short vowel marks are called **ḥarakāt**, "movements", and the **sukūn** is the absence of movement. The word كُوِّرَتْ carries, from right to left: **ḍamma** on the kāf, **shadda and kasra** on the wāw, **fatḥa** on the rāʾ, and **sukūn** on the tāʾ. Each mark's name is an action. The shot follows them in the order the word does, so every beat performs the mark it belongs to:

| Beat | Mark | Its name means | What the beat performs |
|---|---|---|---|
| B0 The Line | (none) | before the word | Silence before any movement |
| B1 The Terrain | **ḍamma** (ُ) | *ḍamm*: gathering, joining | The strip lies along its path, which begins at the ḍamma; the camera gathers the scene |
| B2 The First Turn | **kasra** (ِ) | breaking | The strip breaks from the ground; the first ring opens around nothing |
| B3 The Gathering | **shadda** (ّ) → **fatḥa** (َ) | tightening and doubling → opening | Layers double over layers; at the tuck, light *opens* along the seam |
| B4 Sukūn | **sukūn** (ْ) | stillness | Total stillness |
| B5 The Ascent | the whole word | | The movements are revealed as the word they made |

The strip's dragged trail in the final image runs over the ḍamma, shadda, and fatḥa to the sukūn. **The journey (*safar*) passes through the movements and ends in stillness.**

## 4. The emotional curve

| Beat | Emotion in the viewer | Tension (1–5) | Pace |
|---|---|---|---|
| B0 | Uncertainty and attention: *is something there?* | 1 | Nearly still |
| B1 | Curiosity and slight disorientation of scale | 2 | Patient travel |
| B2 | Wonder at a birth: the first ring around nothing | 3 | Slow, deliberate |
| B3 | Effort and ecstasy: accumulation, days passing | 5 | Gathering, then a quiet tuck |
| B4 | Awe; the held breath | 2, held | Total stillness |
| B5 | Revelation, then humility: *the cosmos was a word* | 4 → 1 | A rising crane, then a long dark |

The peak is not the reveal. It is the **tuck** at f228, the moment the verb completes. The reveal releases that tension, and the last frame leaves the viewer suspended.

## 5. The four dimensional transitions

The brief requires 2D and 3D to interact. Here, each change of dimension has to mean something. A transition that does not carry meaning is cut.

### T1: Line → Plane (B0 → B1). *Seeing more makes more dimensions.*
- **We see:** the hairline of light widens into a flat painted strip as the camera rises and trucks.
- **It means:** the world's dimensions are not given. They are revealed by attention. The viewer's movement creates the plane.
- **How it is built:** purely by camera. At 135 mm and a 3° grazing angle the strip projects to a line. Rising to 1.2 r and moving to 85 mm opens it. The drawn contour fades in over f44–72, so the drawing appears as we come to see it.
- **Failure:** if the line reads as a lens flare or a UI divider, or if it moves before the camera does. **Test:** a viewer describes P02 as "a line of light", not as "a light effect".

### T2: Drawing → Body (B2 lift-off). *Leaving the page is entering being.*
- **We see:** while the strip lies on the ground it is a **drawing**: a pale chalk contour that boils on twos, and flat, unmodulated colour. Where it lifts off, the contour dissolves *ahead* of the light. Then it gains a terminator, thickness, translucency, and a cast shadow.
- **It means:** a line is an idea or a design; light is existence. *Takwīn* is the passage from one to the other.
- **How it is built:** the contour is literally 2D, drawn in Remotion as SVG. The light is literally 3D, rendered in Blender. **The lift-off is also the handover between the two engines.** Both sides read one value, `lift`, so they agree to the pixel (§19.3, §23).
- **Failure:** a cross-fade between two looks (a "filter switch") instead of a moving front along the strip. **Test:** in P05 the boundary between drawn and lit sits exactly at the lift-off, and it travels with the strip.

### T3: Flat space → Deep space (B0 → B4). *Space forms with the sphere.*
- **We see:** the opening is shot on a long lens, so the image is flat, layered like paper cut-outs, and nearly orthographic. As the winding progresses, the lens widens from 135 to 40 mm while the camera closes in to keep the subject's size. Foreground ravines loom, and perspective deepens.
- **It means:** before formation there is no depth. Space is made together with the entity: *takwīn* of space itself.
- **How it is built:** a slow dolly-zoom tied to the winding (lens curve in `timing-score.jpg`). It is never fast enough to read as the "Vertigo" trick.
- **Failure:** a visible zoom pump. **Test:** viewers feel space opening without being able to say why.

### T4: Line → Ring, Volume → Point (B4 → B5). *A line seen from the side is a circle seen from above.*
- **We see:** after the tuck, the sphere's spin settles so that its closing ember seam lies on the equator, a horizon across the sphere. As the camera cranes overhead, the horizon opens into an ellipse and then a perfect **ring**. From above, the sphere is a ring of light the size of the sukūn, sitting exactly where the sukūn belongs.
- **It means:** the volume becomes a point, a mark in a word. The thing we watched being born was the stillness at the end of a verb.
- **Legibility (a hard requirement):** the sukūn is a **hollow ring**. A solid disc in its place would read as a third dot above the tāʾ, turning ت into ث and the word into «كوّرث» (see `typography/sukun-check.jpg`). The ember ring is not decoration. **It is what makes the word read correctly.**
- **Failure:** the ring is too faint against the lit body; the shadow lands on a letter; the sphere is offset from the sukūn position. **Test:** an Arabic reader reads كُوِّرَتْ at the K6 hold, and again at f333 when only the ring remains.

---

# PART II: VISUAL IDENTITY, "ṬĪN WA QIRṬĀS" (CLAY & PAPER)

The film is cosmic in scale but made only of things a hand could hold:
- **Clay** is the ground: the substance of formation, and the soil of the poet's Mesopotamia, where writing began as impressions in clay.
- **Paper** is time, with a night face and a day face.
- **Ink** is night.
- **Light** comes from one lamp.

## 6. The laws

1. **Wound, not assembled.** Nothing forms by particles flying together. Dust is *gathered*, not summoned.
2. **Outline is 2D; light is 3D.** Anything lying on the ground is drawn. Anything that has risen is lit.
3. **One lamp.** The only other light source is the ember, and it appears only after closure.
4. **Everything travels right to left:** camera, strip, light shaft, and shadows.
5. **No pure black, no pure white.** Ember is the only saturated colour, and ink the only cool one.
6. **No visible agent.** The passive voice is honoured.
7. **No conclusion.** The last light is the ring of stillness, and then darkness.
8. **No cuts.** One shot.

## 7. Materials

| Material | Role | Qualities |
|---|---|---|
| **Leather-hard river clay** | Ground, "void", and the word | Matte, with a faint sheen on burrs. Fine cracks and thumb-smoothed areas. Every impressed stroke has soft walls (0.5 r deep) and a raised burr (0.1 r). |
| **Handmade paper strip** (*qirṭās*: mulberry or kozo) | The thing that is wound | Fibrous, torn deckle edges, 0.8 r wide (0.5 r until v002), about 0.012 r thick. Cupped, so its edges catch a line of light. Translucent when backlit. |
| **Iron-gall ink wash** | The night face | Blue-black that browns where it is thin. Brushed lengthwise, with pressed ruling lines (*misṭara*) but no legible text. |
| **Bare paper** | The day face and the entire reverse | Warm and unbleached |
| **Clay dust and paper fibre** | Air, and later the seam crust | Uneven grains, never perfect dots |
| **Ember** | The only light inside the world | A hairline along the closing seam, warm-orange, with a small halation |

## 8. Palette

Tokens are defined in `spec/palette.json` and shown in `storyboard/palette.jpg`.

| Token | Hex | Use |
|---|---|---|
| `VOID` | `#0E0B09` | Unlit space |
| `CLAY_SHADOW` | `#2A211A` | Clay in shadow; the floor of impressions |
| `CLAY` | `#6B5646` | Lit clay |
| `CLAY_BURR` | `#9C8268` | Burrs and lit impression walls |
| `INK_NIGHT` | `#16182A` | Night face (the only cool colour) |
| `INK_BROWN` | `#3B2B1F` | Thin iron-gall washes and ink edges |
| `PAPER_DAY` | `#D9C8A5` | Day face and reverse |
| `PAPER_SHADE` | `#8E7757` | Paper in its own shadow |
| `LINE_CHALK` | `#CDBB98` | The drawn contour of the 2D strip: like silverpoint or chalk on black paper, the line of a design not yet made |
| `LAMP` | `#E8A55A` | Key light colour |
| `LAMP_CORE` | `#FFE1B0` | Brightest highlight allowed |
| `EMBER` | `#FF8A3D` | The seam (the only saturated colour) |

**Grade:** lifted, warm blacks (no pixel below `#0A0806`) with a soft roll-off into `LAMP_CORE`. Shadows lean green-brown, never blue.

## 9. Light

- **Key:** a single warm spot lamp, **low (14° elevation), from screen-right and behind** in B0–B4 (30° behind the X axis). This makes three things happen:
  - The strip's deckle edge is **backlit**: the B0 hairline is light passing through paper fibres.
  - The shaft travels **right to left** across the frame, through dust.
  - In the overhead view the light comes from the upper-right, so **the sukūn's shadow falls lower-left, into the empty clay beyond the end of the word**, toward the unwritten next line. It never lands on a letter.
- **Volumetric:** a shallow, nearly horizontal beam through drifting dust, like light under a door. It is never a cone from the sky.
- **The sphere's terminator** is natural: half light, half dark. The day and night of the strip echo the day and night of the light.
- **Bounce as time:** in B3, as day faces (high albedo) and night faces (low albedo) pass the lit side, the clay beneath the sphere **pulses warm and dark**. Days pass on the land. This is real global illumination in Cycles, with a fallback in §18.
- **Flicker:** lamp intensity varies ±4%, sampled on twos like a flame.
- **Fill:** none, apart from the clay's own bounce. *(M3: that bounce is amplified, as a bounce card would be on set: `L_clay_fill`, §18. Lit only from behind, the ball's front was dark and its days and nights did not read.)*
- **Ember:** emissive, in its own light group, independent of the lamp dim. It is the last light in the film.

## 10. Camera language

- A **slow, low observer**, ending in a god's-eye view.
- **Lens progression, which makes space:** 135 mm (flat) → 85 → 50 → 40 mm (deep) → 35 mm overhead. See T3.
- No cuts. All lateral travel is right to left.
- At macro scale the impressed strokes read as **ravines and curved slivers of lit wall**: a landscape. They resolve into letters only during the crane.
- Depth of field is real (Cycles), tuned per beat in `spec/camera.json`. Foreground ravines are soft, the strip and sphere are sharp, and in B5 focus racks to the clay.
- Camera motion blur is on, at a 180° shutter. **Object motion blur is off for the strip and sphere**, because stop-motion objects do not blur.

## 11. Motion language

| Element | Cadence | Why |
|---|---|---|
| Camera, lamp level, sphere settle, lens | **On ones** | The observer is continuous and cinematic |
| Winding progress `w(f)` and the ball's turn | **On ones** *(decided at M2)* | On twos, the ball turned up to 152° between drawings, too fast to follow. The motion test chose 7 wraps on ones (at most 61° a frame). The hand-made feel stays in the peel, the tip breath, the boil, the flicker and the grain. |
| Drawn contour boil | On twos, cycling 3 variants | It is drawn |
| Lamp flicker samples | On twos | Flame, not electricity |
| Dust drift | On ones, very slow | Air |
| Grain reseed | On twos | Film and paper surface |

**Easing:** long decelerations. B3 is the only accelerating passage, and it ends in a soft **tuck**. **No overshoot, springs, bounce, or wobble.**

## 12. Typography

The only text in the film is **كُوِّرَتْ**, impressed in the clay. There are no overlays, titles, or subtitles.

- **Verified on 2026-12-18** by rendering in Chromium: Amiri and Noto Naskh Arabic both draw the sukūn as a **hollow ring**. The sphere replaces the sukūn, and its ember ring reproduces it (§5 T4).
- **Prototype typeface:** **Amiri Regular** (OFL), bundled at `assets/fonts/Amiri-Regular-arabic.woff2` with its licence. It is classical naskh with pen modulation. In Amiri the kasra sits *below* the word under the wāw, and the shadda sits above. **Fallback:** Noto Naskh Arabic, which has more compact diacritics.
- **Production:** commission a calligrapher to write the word with a reed pen in naskh, without the final sukūn. Scan it at 1200 dpi and turn it into a height map. Re-measure `spec/world.json` afterwards.
- **Scale (measured):** with the sukūn ring's outer diameter equal to 2 r, the word with its diacritics is **25.4 r × 18.9 r**, and one em is about 11.5 r. Mark positions are listed in `spec/world.json → word.marks`.
- **Blender cannot shape Arabic.** Its text objects draw unjoined letters, left to right. The word must therefore come into Blender as a **height map image made by a browser** (Chromium shapes Arabic correctly) or from the calligrapher's scan. **Never use a Blender text object for this word.**

## 13. Image surface

- Paper grain over the whole frame at 5–7%, reseeded on twos.
- A soft vignette, heavier at the bottom.
- No chromatic aberration, global bloom, lens dirt, or flares.

## 14. References and anti-references

**Tone references** (for mood, never for imitation):
- Georges de La Tour: single-flame chiaroscuro.
- Isamu Noguchi's *Akari* lamps: paper wound around light.
- Yuri Norstein's *Tale of Tales*: haze, layered planes, breathing time.
- Sergei Parajanov's *The Color of Pomegranates*: ritual stillness.
- Mesopotamian clay tablets and seal impressions: writing as relief read by light.
- Hassan Massoudy: breath and gesture in the Arabic letter.

**Anti-references** (if a frame looks like any of these, it is wrong):
- Particle swirls into a glowing orb
- Starfields, nebulae, planets, and rings
- Lens flares
- Gold arabesque or girih wallpapers
- Type that "writes itself on"
- Ken Burns moves on stills
- AI-slideshow cross-fades
- Hands, figures, or faces
- Any visible "magic" force effect

---

# PART III: STORYBOARD

## 15. Shot cards

Every card gives the shot's **purpose** first. If a choice in the card does not serve that purpose, drop the choice.
World units are r = 1 (the sphere's final radius). Positions and lenses come from `spec/camera.json` and `spec/world.json`.

---

### B0 — THE LINE · f0–47 · 0.00–2.00 s · *before the word*

| P01 · f0 | P02 · f40 |
|---|---|
| ![P01](storyboard/panels/P01_f000.jpg) | ![P02](storyboard/panels/P02_f040.jpg) |

- **Purpose:** establish the undefined state and make the viewer *look*. The first form in the film is one-dimensional: a line, with no scale, no identity, and no name.
- **Emotion:** attention and uncertainty.
- **Composition:** warm near-black. A soft lamp shaft from frame-right sits in the upper-middle third. The hairline lies about 58% down the frame, spans two thirds of the width, and rises very slightly to the right (it recedes toward the lamp). Negative space dominates.
- **Camera:** K0 → K1, 135 mm, 1.1 r above the clay, 26 r from the strip. A grazing angle of about 2.5° makes the strip a line. Nearly locked off, with a 1.5% push. f/4, focus on the strip edge.
- **Lighting:** lamp at 35% → 60%. The strip edge is **backlit**, so the line is light through paper fibres. The ground is barely separated from the void.
- **Materials:** visible only as the paper's translucent deckle edge and dust motes (clay grains, fibres, rare ink droplets).
- **Animation:** the line fades in over f8–40 *as the lamp rises* (it is not keyed separately). Dust drifts at about 0.002 r per frame. Nothing else moves.
- **2D/3D:** all 3D, reading as 1D. Contour opacity is 0 (it fades in from f44).
- **Out:** no event. The camera simply begins to travel.
- **Engines:** Blender (all). Remotion: void plate, grain, vignette.
- **Must not:** look like a lens flare, a UI line, or a horizon glow.
- **Review frames:** 0, 40.

---

### B1 — THE TERRAIN · f48–107 · 2.00–4.50 s · *ḍamma (gathering)*

| P03 · f72 | P04 · f100 |
|---|---|
| ![P03](storyboard/panels/P03_f072.jpg) | ![P04](storyboard/panels/P04_f100.jpg) |

- **Purpose:** the journey (*safar*) and the deception of scale. The line opens into a **plane**, the strip, which is **drawn, not lit**: writing lying on a page. The ground is a landscape of curved lit slivers that the viewer reads as terrain. In fact they are letters.
- **Emotion:** curiosity and slight disorientation.
- **Composition:** the strip runs diagonally from near-left to far-right, toward the lamp and the unseen ḍamma. Ravines (impressed strokes) cross the lower half, soft in the foreground. The upper half is void and shaft. By P04 the strip's **tip** sits left of centre, with empty darkness above it where the sphere will be.
- **Camera:** K1 → K2. Trucks **right to left** from x 14.6 → 3.5, pushes in from z 23.4 → 15.6, and rises 1.1 → 1.2 r. The lens moves 135 → 85 mm (the start of T3). Editorial ease. Focus racks along the strip, with f/2.8 keeping the foreground soft.
- **Lighting:** lamp at 60% → 80%. Raking light picks out the far walls of the impressions as thin bright curves. The strip's top surface is evenly lit (the flat shader, §19.3).
- **Materials:** the strip's night face is up: ink wash, brown thin edges, faint ruling lines, and two short stretches of bare day paper. The clay is leather-hard with burrs.
- **Animation:**
  - The contour fades in over f44–72 and boils on twos.
  - The strip is still.
  - At **f98–102 the tip breathes**: it lifts 0.05 r and settles, the first sign of will.
- **2D/3D:** this is the strip's pure 2D state: flat colour plus the contour, and receiving only cast shadows.
- **Out:** the breath becomes the lift.
- **Engines:** Blender: strip, clay, light. Remotion: contour layer, which reads `contour_####.json` and is masked by `matte_####.png`.
- **Must not:** read as a road or a rail. Keep the strip thin and organic, with a torn edge.
- **Review frames:** 72, 100.

---

### B2 — THE FIRST TURN · f108–167 · 4.50–7.00 s · *kasra (breaking away)*

| P05 · f114 | P06 · f150 |
|---|---|
| ![P05](storyboard/panels/P05_f114.jpg) | ![P06](storyboard/panels/P06_f150.jpg) |

- **Purpose:** the birth. The strip **breaks** from the ground (kasra) and, crossing from drawing to body (T2), makes **its first ring around nothing**. This is the most important image of the first half.
- **Emotion:** wonder.
- **Composition:** the lifting strip rises from the lower centre into the beam. The first ring is centred slightly left of the frame centre, tilted about 18°, and its empty centre shows the void. The tail runs away to the lower right.
- **Camera:** K2 → K3. Arcs about 16° from right to front-left, 85 → 50 mm, and retreats to 16.5 r to keep the ring's size while depth grows (T3). It tilts up slightly so the ring sits against the void. f/2.0 on the sphere centre.
- **Lighting:** lamp at 80% → 100%. The lifted strip gains a terminator, a rim highlight on its edges, and a translucent glow where the paper's day face is backlit. It casts a soft shadow on the clay, falling left.
- **Materials:** the lifted part uses the full paper shader (translucent, rough, with fibre bump). Front and back faces differ (ink or paper versus always paper).
- **Animation:**
  - **Peel-off over f108–120:** the lift point travels along the strip, and the drawn-to-lit front travels with it.
  - Winding begins at f120 (`w` = 0). The first ring closes at **f150** (`w` ≈ 0.06), and `w` reaches 0.15 by f167, on ones.
  - The ball starts to turn as if held in an invisible palm. The feed point stays fixed in the world, and the tail reels in right to left.
  - Dust near the core starts to lean toward it.
- **2D/3D:** **T2 happens here.** It is one strip: drawn where it lies flat, lit where it has lifted.
- **Out:** continuous. The winding accelerates.
- **Engines:** Blender computes `lift` and renders the light. Remotion fades the contour by the same `lift` value through `contour.alpha`.
- **Must not:** show a hand, a pivot, or a visible axle. The centre must stay **empty** until the third wrap.
- **Review frames:** 114, 150.

---

### B3 — THE GATHERING · f168–239 · 7.00–10.00 s · *shadda (tightening) → fatḥa (opening)*

| P07 · f190 | P08 · f228 |
|---|---|
| ![P07](storyboard/panels/P07_f190.jpg) | ![P08](storyboard/panels/P08_f228.jpg) |

- **Purpose:** labour and accumulation. Layer doubles on layer (shadda), and **night is wound over day**. The land feels days passing. The beat climaxes in the **tuck** (f228), the moment the passive verb completes. Light *opens* along the closing seam (fatḥa).
- **Emotion:** effort, rising to ecstasy, then a quiet decisive stop.
- **Composition:** the sphere is centred slightly left and fills about 33% of the frame height. The tail and its feed come in from the lower right. Ravines fill the lower third. The dust converging on the sphere gives the frame its only diagonal energy, running right to left.
- **Camera:** K3 → K4. Pushes in to 11.7 r, 50 → 40 mm, and the arc decelerates to a stop. f/2.0.
- **Lighting:** lamp at 100%. **Ground pulse:** the bounce under the sphere alternates warm and dark as day and night faces pass the lit side (§18).
- **Materials:**
  - Striations of ink and paper accumulate in criss-cross bands.
  - Captured dust settles into the seams as a pale clay crust (a crust tint on the strip's edges, grown by capture density).
  - From f228, the ember emitter appears along the last wrap's edge.
- **Animation:**
  - `w`: 0.15 at f168 → 0.38 at f190 → 0.62 at f205 (peak speed) → 0.90 at f220 → **1.0 at f228**, with an ease-out on the last segment. On ones.
  - The tail slides right to left. Its last length whips in from out of frame on the right.
  - About 70% of the dust is captured between f140 and f232.
  - The ember ramps in over f228–236.
- **2D/3D:** by f228 nothing 2D remains. The only trace is the dragged trail in the clay dust, part of the clay surface.
- **Out:** momentum carries the sphere into the settle.
- **Engines:** Blender, plus Remotion's halation from the ember pass.
- **Must not:** become a CG spin-up. Keep heavy, hand-turned inertia, and no motion blur on the sphere. *(It was on twos until M2; seven wraps on ones keep the turn under about 61° a frame, so the turn can be followed.)*
- **Review frames:** 190, 228.

---

### B4 — SUKŪN · f240–269 · 10.00–11.25 s · *sukūn (stillness)*

| P09 · f250 |
|---|
| ![P09](storyboard/panels/P09_f250.jpg) |

- **Purpose:** the held breath of «عندما». **Absolute stillness** after labour. This beat also prepares T4: the seam has levelled into a **horizon of ember** across the sphere, rhyming with the B0 hairline.
- **Emotion:** awe.
- **Composition:** the sphere is centred slightly left, with the ember horizon exactly level. Half of it is lit from the right and half is dark. Ravines lie still below.
- **Camera:** K4 = K5, locked, with a sub-pixel breathing drift (≤ 0.003 r).
- **Lighting:** lamp at 100% with flicker. The ember breathes ±6% over a 36-frame period.
- **Materials:** the completed sphere: paper strata, seam crust, ember thread.
- **Animation:**
  - Over f228–252, the residual spin decays (τ = 6 frames) **and** the closing seam's plane rotates to horizontal, so its normal points +Y.
  - From **f252**: nothing moves except flicker and ember breath. Dust is frozen; drift is multiplied by zero.
- **Out:** the camera begins to rise at f270.
- **Must not:** contain any secondary motion: no floating dust, no camera wobble, no shimmer.
- **Review frames:** 250.

---

### B5 — THE ASCENT · f270–335 · 11.25–14.00 s · *the whole word*

| P10 · f288 | P11 · f312 | P12 · f333 |
|---|---|---|
| ![P10](storyboard/panels/P10_f288.jpg) | ![P11](storyboard/panels/P11_f312.jpg) | ![P12](storyboard/panels/P12_f333.jpg) |

- **Purpose:** revelation through scale inversion. The ravines were **letters**, the void was a **field of clay**, and the sphere is the **sukūn**. The horizon of ember becomes a **ring** (T4). Then humility: the lamp leaves, and only the ring of stillness remains.
- **Emotion:** revelation, then quiet, then suspension.
- **Composition (P11):** top-down. The word is centred, at 57% of the frame width, with clay negative space around it. The sphere sits at the sukūn position, upper-left of the word. Its soft shadow falls lower-left into empty clay. The faint dragged trail arcs from beyond the right edge, over the ḍamma, shadda and fatḥa, to the sphere.
- **Camera:** K5 → K6.
  - **Crane, f270–306:** up and back through the crane control point (2, 12, 20), then over the word. 40 → 35 mm.
  - Orientation is **slerped with quaternions**. The final up vector is −Z, so the word reads correctly.
  - Focus racks to the clay, at f/8.
  - **Hold, f306–323:** locked.
- **Lighting:** lamp at 100% through the crane. The impressions read by raking light from the upper-right.
  - **Dim, f324–335:** ease-in to 0.
  - Ember fades only over f330–335, so **the ring is the last light**, and it goes out on the final frame.
- **Materials:** clay impressions with burrs; the dragged trail as disturbed, lighter dust on the clay.
- **Animation:** only the camera, the dim, and the ember breath.
- **Engines:** Blender: everything lit. Remotion: halation (which strengthens the ring's read as the lamp dims), grain, and vignette.
- **Must not:** let the shadow land on a letter, offset the sphere from the sukūn position, or let the word appear by any means other than light (no fades or overlays).
- **Review frames:** 288, 312, 333.

---

# PART IV: TECHNICAL SPECIFICATION

## 16. Timing

All numbers live in `spec/timeline.json`. Frames are 0-based, identical in Blender (frame_start = 0) and Remotion, and run at 24 fps for 336 frames.

![Timing score](storyboard/diagrams/timing-score.jpg)

| Beat | Frames | Seconds | Key events |
|---|---|---|---|
| B0 | 0–47 | 0.00–2.00 | Hairline in 8→40 |
| B1 | 48–107 | 2.00–4.50 | Truck 48→108 · contour in 44→72 · tip breath 98–102 |
| B2 | 108–167 | 4.50–7.00 | Peel-off 108–120 · first ring closes 150 |
| B3 | 168–239 | 7.00–10.00 | Peak speed 205 · **tuck 228** · ember in 228→236 |
| B4 | 240–269 | 10.00–11.25 | Seam settle and spin decay 228→252 · stillness 252–269 |
| B5 | 270–335 | 11.25–14.00 | Crane 270→306 · hold 306–323 · lamp dim 324–335 · ember out 330–335 |

**Curves** (keys are in the JSON):
- `wind` uses monotone-cubic interpolation, sampled at `wind.cadence` (ones since M2).
- `lamp` uses monotone-cubic interpolation, with an `inCubic` dim, multiplied by flicker (`noise2D`, ±4%, on twos).
- `ember` is a ramp, then a breath (±6% over 36 frames), then a fade.
- `dust` captures a fraction (0.7) between f140 and f232 with the `gather` ease (cubic-bezier 0.35, 0, 0.15, 1; it replaced outCubic at M2) over 18–30 frames, and freezes over f240–252.
- `spinSettle` decays with τ = 6 and ends with the seam normal at +Y.
- `contourBoil.globalOpacity` runs from 0 at f44 to 1 at f72.

## 17. Camera

The values come from `spec/camera.json`. The sensor is 36 mm wide with horizontal fit. Units are r.

| Key | f | Lens | Position | Target | Ease to next |
|---|---|---|---|---|---|
| K0 | 0 | 135 | (14.9, 1.10, 24.0) | (6.0, 0.40, −0.4) | linear (1.5% push) |
| K1 | 48 | 135 | (14.6, 1.10, 23.4) | (5.9, 0.40, −0.4) | dolly = bezier(0.4, 0.0248, 0.6, 1) |
| K2 | 108 | 85 | (3.5, 1.20, 15.6) | (0.3, 0.70, 0.0) | inOutSine |
| K3 | 168 | 50 | (−1.15, 1.25, 16.5) | S = (0, 1.15, 0) | settle = bezier(0.37, 0, 0.2, 1) |
| K4 | 240 | 40 | (−2.07, 1.30, 11.7) | S | hold |
| K5 | 270 | 40 | = K4, micro-drift | S | crane = bezier(0.6, 0, 0.2, 1) |
| K6 | 306 | 35 | (8.13, 43.5, 7.02) | (8.13, 0, 7.02), up −Z | hold |

- **Interpolation:** position uses centripetal Catmull-Rom through the keys, plus the crane control point (2, 12, 20) between K5 and K6. Orientation is a quaternion slerp. Lens uses the position's ease.
- **Implementation:** evaluate per frame in a script (`blender/scripts/camera_math.py`) and bake one key per frame in Blender. Do not rely on Blender's own Bézier handles. The keys use **LINEAR** interpolation: values at whole frames are exactly the script's, and the sub-frame motion that motion blur samples stays continuous (with CONSTANT keys the camera, the one thing meant to blur, would not). The lamp's power keys are CONSTANT, because flicker is on twos.
- **Eases (retuned after the M0 review):** every key is entered and left at matching speed. `dolly` leaves K1 at the K0 → K1 push speed (y1/x1 = 0.0619, the push speed over the K1 → K2 mean speed; recompute it if K0, K1 or K2 move) and comes to rest at K2. The truck is 30% done at f70 and 92% at f96, the `tipReached` event. `settle` starts from rest at K3 and lands softly on the K4 hold. v2 used `editorial`, bezier(0.2, 0.8, 0.2, 1), which left K1 and K3 at about four times the mean speed: a jolt in one take. `tests/test_camera_math.py` now fails any such jump.
- **M0 review:** `blender/review/camera_table.md` and `camera_path.jpg`.
- **Focus distance** is baked per frame from the focus target in `camera.json → focus`.
- **Blockout status:** these are starting values, to be tuned at M1. The beats, the lens progression, and the right-to-left rule are fixed.

## 18. Lighting

| Light | Spec | Notes |
|---|---|---|
| **Lamp** | Spot at (50.4, 16.7, −29.1), aimed at the word's centre (8.13, 0, 7.02). Cone 44°, blend 0.5, radius 2.0 r. Power 280 kW (M1 exposure, frozen). Colour `LAMP` (or blackbody about 2700 K, matched to `LAMP`). | Light group `LG_lamp`. Power baked per frame = exposure × `lamp(f)` × flicker. **Constraint:** the sukūn shadow falls into empty clay to the lower-left at K6. Adjust the azimuth between 20° and 35° if it does not. |
| **Volume** | A box 70 × 8 × 40 r around the action. Principled Volume, anisotropy 0.45, colour slightly warm. Density is modulated by a slow 4D noise (W = frame × 0.002): nearly clear (0.0005) with drifts up to 0.012 where the noise is high. It fades out with height (full below 0.5 r, none at 7 r) and with ground distance from S (full within 8 r, none past 20 r). *(M3: the spec's 0.015–0.04 everywhere dimmed the scene by half and read as fog; even air also made a lit wall behind the action. Now low and near, like light under a door.)* **v002: a band, not a haze.** Density 0.01–0.1 (same noise), only inside a band: 1.6–3.8 r above the clay (full 2.1–2.8), 3–26 r behind the action (spec −z, toward the lamp; full 6–20), across spec x −30…52, smoothstep at every edge; it fades out over f270–300. The box is 90 × 8 × 64 r. Seen from the camera (1.1–1.3 r up in B0–B4) it is the warm shaft of P01–P09: 2–13° above the horizon, off it, behind the ball's upper half, brightest toward the lamp on the right. At f190 it adds about 30 of 255 (screen). | Rendered in its own view layer, `VL_volume`, with solids as holdout → `volume_####.png` |
| **Ember** | Emission tube (radius 0.006 r) along the closing seam, colour `EMBER`, strength from `ember(f)` | Light group `LG_ember` → `ember_####.png`. It lights the nearby paper. |
| **Bounce pulse** | Natural global illumination from the day and night faces. **M3: too weak to read** (with and without the strip casting diffuse light, the clay under the ball changed by at most 3 of 255 at f228), so the fallback is on: `L_bounce`, a 2 r disc at S facing down, light-linked to the clay only, colour `PAPER_DAY` under the lamp, energy = 40 W × `lamp(f)` × flicker × the baked pulse (`bake_bounce.py` → `cache/bounce.json`: the ball's lit, downward-facing albedo, divided by its B3 mean). | Part of `LG_lamp`. From the pulse's trough (f205) to its peak (f228) the clay under the ball goes from 57 to 77 of 255. |
| **Clay fill (M3)** | `L_clay_fill`: the lit clay in front of the ball, bouncing up onto it. A 4 r disc on the clay, 2.5 r from S towards the camera (keyed per frame), aimed at S, light-linked to the strip and the dust only. Colour `CLAY` under the lamp; energy = 40 W × `lamp(f)` × flicker. | Part of `LG_lamp`. At f228 the lamp is 128° round from the camera: without it the ball's front was black and its ink and paper did not read. |
| **World** | Black, strength 0 | All light is motivated |

## 19. Materials and shaders

All materials are Blender Cycles node recipes. Colour values come from `palette.json`, converted to linear.

### 19.1 Clay (`M_clay`)
- Principled BSDF:
  - Base colour `CLAY` with a large-scale noise variation (±6% value). *(v002: × 0.55 in linear, and Specular IOR level 0.15, not 0.5: with the lamp behind the action, most of the lit clay the camera saw in B3–K6 was grazing sheen. The land is now darker than the ball, as in the panels; the word still reads at K6.)*
  - Roughness 0.78, falling to 0.62 on burrs (from the word height-map gradient and a curvature mask).
  - No subsurface.
- Bump: fine noise, plus the scanned clay normal map in production.
- **Displacement (geometry):** a grid at 0.02 r resolution over the word area, with a Displace modifier driven by `T_word_height` (16-bit). Impressions are −0.5 r (−0.3 r for diacritics), the burr is +0.1 r, and wall softness is 0.2 r. A coarser grid is used elsewhere.
- **Trail:** a texture (`T_trail`) baked by the strip script, accumulated where the tail lay. It lightens the albedo by 8% and raises roughness, which reads as disturbed dust.

### 19.2 Word height map (`T_word_height`)
- `tools/make_word_mask.js`: Chromium renders **كُوِّرَت** (without the sukūn) in Amiri at 8192 px wide, white on black, using the anchor and scale in `world.json`. It writes two masks (the word, and the bare letters), registered so the typeset sukūn's centre sits on `word.sukunAnchor`, and checks the ring diameter (2.05 r) and the word's boxes against the spec.
- `blender/scripts/heightmap_from_mask.py` (numpy): Gaussian walls (σ = wallSoftness / 2.56), so thin strokes press shallower; letters to −0.5 r and diacritics to −0.3 r; a burr band just outside every wall, gained so a straight edge peaks at exactly +0.1 r, and bent over smoothly where two burrs meet (at most +0.15 r) → **16-bit PNG** with a JSON that gives the Displace strength and mid level.
- It also writes `T_word_envelope.npy`, the surface the tail lies on: the clay's upper envelope under the strip's half-width, smoothed (σ 0.3 r). Paper bridges the hollows and rides over the burrs, never through them.
- **The sukūn anchor is not under S (M1).** S is 1.15 r above the clay and K6 is not overhead, so from K6 the sphere's centre appears over the clay point (−0.221, 0, −0.191). The word is typeset there, which puts the sphere exactly on the sukūn in the final frame.
- Blender's text objects are **forbidden** for this word (§12).

### 19.3 Strip (`M_strip`): the 2D ↔ 3D shader
- **Inputs:**
  - The mesh attribute `s` (length coordinate in r), baked into UV.x.
  - A driver value `L` (wound length this frame).
  - A lift-off length of 0.6 r.
- **Lift:** `lift = 1 − smoothstep(s_lift − 0.6, s_lift, s)`, where the driver value `s_lift(f)` is the material coordinate at the point where the strip meets the clay. Lift is 0 on the clay (drawn) and 1 from 0.6 r up the free span onward (body). (Convention: *s* = 0 is the tip, wound first. v2 of this document wrote `smoothstep(L − 0.6, L, s)`, which has the wrong sign and ignores the free span; corrected at M0.)
- **Flat state (`lift = 0`, "drawn"):** Diffuse BSDF with **its normal replaced by the constant direction to the lamp**. The surface is then lit evenly, with no shading by its own form, yet **it still receives cast shadows**. Albedo comes from the painted texture. There is no bump.
- **Lifted state (`lift = 1`, "body"):**
  - A Principled BSDF (roughness 0.85, sheen 0.1) mixed with a Translucent BSDF (0.25), plus fibre bump.
  - Thin-walled, with no refraction.
- **Section (v002):** off the ball, straight across the binormal, with the edges cupped up by 0.02 r. On the ball each edge lies half a width along the great circle across the strip, at the centre's own radius (plus the cup), so the 0.8 r strip nests in its layer (a straight section would stand 0.1 r proud at the innermost wrap, against 0.026 r between wraps). The section bends from straight to curved over 0.4 r past the contact; the strip's end presses onto the ball on the tuck's frame, so the wound strip is rigid from there (the ember rides it). `test_closed_ball.py` checks both: under 0.5% of the ball open (none at 0.8 r; 4.3% at 0.5 r), and every wound edge at its centre's radius plus the cup.
- **Faces:** ~~`Geometry → Backfacing`~~ **(M3: material slots.)** On a solidified strip both shells face the camera, so Backfacing cannot tell them apart. The original faces (up on the clay, outward on the ball, and the outer side of the paper) take `M_strip`, the front (A1: alternating stretches of night ink and day paper along U). Solidify's shell and rims take `M_strip_back` (A2: always paper), through material offsets of 1.
- **Paint (M3):** `paint_strip.py` (numpy, seeded by `world.strip.paintSeed`) paints the front at 96 px/r along the strip's whole length: five stretches of iron-gall wash, 2.5–6 r long, `INK_NIGHT` where dense and `INK_BROWN` where thin, brushed lengthwise, with ends that wander across the strip and one end that runs dry; mistara ruling pressed at 0.1, 0.2, 0.3 and 0.4 r from the edge; a torn deckle in alpha (0.004–0.014 r). It also writes the relief and the albedo along s, which the bounce bake reads. It must be re-run whenever `S_total` changes. *(v002: the first stretch starts 0.4 r from the tip (it started at 3.7 r, and B1–B2 see only s 0–2.6 r); the dense ink's albedo is `world.strip.inkAlbedo` #22367C, not `INK_NIGHT`, which rendered brown-black under the lamp and the 3400 K view balance; the brown thin wash covers less of each stretch (density 0.15–0.6, was 0.3–0.85). Now six stretches, 21.8 of 46.1 r inked.)*
- **Paper body (M3):** Specular IOR level 0.2, not 0.5: the default gave the ball a glassy Fresnel rim.
- **AOV `flat` = 1 − lift.** Remotion uses this matte to mask the contour.
- **Seam crust:** a `CLAY_BURR` tint within 0.04 r of the strip's edges, weighted by a crust-density attribute baked from dust capture. *(M3: a static point attribute, a Gaussian (σ 0.3 r) of where along s the gathered dust lands (`dust_attrs.json → landS`), gated per frame by s < L, so it shows only once that part is wound.)*

### 19.4 Dust (`M_dust_*`)
- Three instanced meshes: a clay grain (diffuse, `CLAY_BURR` ± 10%), a fibre (translucent `PAPER_DAY`), and an ink droplet (glossy `INK_NIGHT`, roughness 0.15, rare).

### 19.5 Ember (`M_ember`)
- Emission `EMBER`, strength = base × `ember(f)`, assigned to `LG_ember`. The base is set at M3 so that the overhead ring reads at f333 with the lamp at 0. *(M3: base 40. Rendered with the lamp off at f333, the ring reads closed and glowing. The emitter now runs along the seam's outer edge itself, 0.004 r outward along the strip's binormal, so the cupped edges no longer hide half of it.)*

### 19.6 Volume (`M_air`)
- As in §18. Its tint is the `LAMP` colour at 20% saturation.

## 20. Geometry and motion systems

Everything is a **pure function of the frame**. There are **no simulations** (no particle physics, cloth, or rigid bodies). All shared maths lives in **`blender/scripts/strip_math.py`** (numpy). Its outputs are baked to caches that Blender reads.

1. **Wound path `W(s)`, sphere-local.** A precessing great circle: its axis advances by the golden angle (≈137.5°) per wrap, with a slow tilt (mean 1.1 rad, ±0.35 rad over the 7 wraps), and its radius grows from 0.82 to 1.0. This gives a smooth ball-of-string criss-cross with no corners. `S_total` is its arc length: **46.1 r** (7 wraps, since the M2 motion test; 61.5 r with the earlier 9). **The last wrap is planar (M3):** the axis's precession eases to a stop over the quarter-wrap before it (`SEAM_HOLD_EASE`), so the closing seam lies in one plane and settles into a level, closed ring. Before that, the last wrap was 0.82 r off any plane and its ends 1.9 r apart, and the overhead ring read as two broken arcs. (This shortened `S_total` from 47.9 r.)
2. **Contact and free span.** The strip runs onto the sphere at a fixed world contact point `C`: the tangent point on the sphere's right side as seen from `world.json → strip.feedPointWorld`. From `C` a **free span** (a cubic Bézier close to a quarter-ellipse, about 1.5 r long) turns down to the clay and lands along the tail's direction. The strip therefore rises off the clay and climbs onto the sphere's right side, so the ball's right side moves up and its top travels right to left.
3. **Tail `T(u)`.** A centripetal Catmull-Rom spline through `world.json → strip.tailControlPoints`, on the clay at height (clay height + 0.004 r), where clay height is the word's envelope (§19.2). It bridges the hollows of the impressed diacritics instead of draping into them, and rises over their burrs. Its first point is where the strip meets the clay. At M0 it moved from x = 0.8 to x = 1.95, about one radius to the +X side of the contact, because from x = 0.8 the free span had to U-turn under the sphere. The tail is trimmed or extended straight past its last point so that its length equals `S_total` (M0: extended about 6 r).
4. **Reeling.** `L(f) = wind(floor(f/2)·2) × S_total`. The unwound material lies on the feed path `G(q)`: the free span for q < λ (its length), then `T(q − λ)`. With `peel(f)` = smoothstep over the peel-off (f108–120), material *s* is at `q = s − L + λ·(1 − peel)`. If q ≤ 0 it is wound, at `S + R(f)·W(s)`; otherwise it is at `G(q)`. Before the peel-off the whole strip lies on the tail with its tip at `T(0)`. **The peel-off is the first pull on the line:** the whole strip is drawn λ toward the sphere and the tip climbs the free span to `C`. Then winding begins.
5. **Orientation `R(f)`.** Solved analytically: the rotation that takes the local frame at `W(L)` (radial, tangent) to the fixed contact frame, so `W(L)` sits at `C` and the strip leaves along the free span without a kink. After the tuck, the residual spin decays (τ = 6) and the closing seam's plane is rotated level (normal → +Y). Both are normalised to finish exactly at f252.
6. **The tip breath (f98–102)** is an offset on the resting tip only (0.03 r over the first 0.5 r).
7. **Dust.** 3,200 seeded particles. Free particles drift in closed form (a sum of sines plus a slow right-to-left advection) on a clock that eases to a stop over the freeze. The captured 70% start in a half-shell 1.3–5 r on the sphere's **right (+x) side** and hang there, without advection, until gathered. Each has a seeded capture time `tc_i` and duration inside the capture window. It eases (`gather`, cubic-bezier 0.35, 0, 0.15, 1: from rest, with a long soft landing) to a landing point fixed in the world, on strip just wound behind the contact. It flies **around** the ball: radius and direction about S are eased apart, so it never passes through it. Then it rides `R(f)`, and later wraps bury it in the seams. *(M2: outCubic snatched every grain from rest to 0.7 r/frame in one frame; straight flights crossed the empty centre; targets on the turning ball made grains jump across it.)*
8. **Cadence (as §11).** The peel and the tip breath are on twos. The winding (L and the ball's turn) is on ones, set by `timeline.curves.wind.cadence`, which moves both together. The settle after the tuck, the dust's drift and its capture flight are on ones, as are the camera and lamp level. Landed dust rides the ball. *(M2: until then the code held the settle and all dust on twos, against §11. The winding was on twos until the M2 motion test.)*
9. **Caches:**
   - `cache/strip.pc2`: fixed topology of about 5,200 segments × 3 cross-section vertices (cupped), 336 frames.
   - `cache/dust.pc2`: a point mesh, read by a Mesh Cache modifier, then instanced with Geometry Nodes (*Instance on Points*).
   - `cache/strip_L.json`: L(f), s_lift(f) and peel(f), for the shader drivers.
   - `cache/sphere_rotation.json`: R(f) as a quaternion, keyed CONSTANT on `S_pivot`, which carries the ember.
   - `cache/ember_curve.json`: the closing seam's path, sphere-local: the last wrap's upper edge once level. `bake_strip.py` checks that it is rigid in the ball's frame after the tuck.
   - `cache/dust_attrs.json`: kind, size and rotation per particle, for `GN_dust_instances`.
   - `textures/T_trail.png`: the union of the tail's footprints on the clay.

## 21. Assets and production techniques

The **prototype** column is procedural and needs no scans. The **production** column replaces it later.

| # | Asset | Prototype | Production |
|---|---|---|---|
| A1 | Strip front (night/day stretches) | Procedural texture: ink-wash noise, lengthwise brush streaks, ruling lines. 8192 × 256. | Iron-gall washes on 3–4 one-metre kozo strips, scanned at 600 dpi and stitched |
| A2 | Strip back | Fibre noise over `PAPER_DAY` | Scan |
| A3 | Deckle-edge alpha | Procedural noise edge | Scan of the torn edge |
| A4 | Paper normal and roughness | From A1/A2 | Photometric-stereo scan |
| A5 | Clay albedo, normal, roughness | Layered noise with cracks | Photogrammetry or a scanned clay slab |
| A6 | Word height map | Amiri via Chromium → numpy (16-bit) | The calligrapher's reed-pen naskh, or a real clay impression, scanned |
| A7 | Trail | Baked by the strip script | Same |
| A8 | Void plate (Remotion) | Procedural, very dark warm noise | Scanned ink wash on black paper, 4K |
| A9 | Dust meshes | 3 low-poly meshes plus variations | Macro photos used as reference |
| A10 | Grain (Remotion) | SVG `feTurbulence` | Scanned paper grain |
| A11 | Contour variants | 3 seeds of SVG displacement | A reed-pen contour drawn 3× and scanned, used as an SVG brush |

**Physical reference shoot** (recommended before M3, about half a day): wind a real 2 cm kozo strip, starting around a removable pin, into a 6 cm ball, under one tungsten lamp at 14°, on leather-hard clay. Shoot at 24 fps. Press the calligraphy into a clay slab at the same session. The result is ground truth for translucency, cupping, the terminator, and how the impressions read in raking light.

---

# PART V: IMPLEMENTATION

## 22. Repository findings

These were inspected on 2026-12-18.

- **This branch** (`claude/hopeful-shannon-soyrky`) holds the **Archive Desk** Node/Express app at the repository root. **It must stay untouched.** All film work lives under `projects/safar-al-takween/`.
- **Earlier Remotion projects** exist on other, unmerged branches: `reel2` (Remotion 4.0.550), `XTQ_Jurf_Reel` (with a useful pattern: local `FontFace` plus `delayRender`/`cancelRender`), and a `motion-graphics` engine (React 19, with environment-based browser resolution). None of them uses 3D. **Do not import from them.** Copy patterns only.
- **Blender is not installed** in this cloud container. The current Blender release line is **5.3** (the `bpy` package on PyPI is at 5.3.1). All Blender work in this document is specification only. **Nothing has been run in Blender.**
- **Chromium and Playwright are available** here. They produced the storyboard images and the typography measurements.

## 23. Pipeline and why it is split

![Pipeline](storyboard/diagrams/pipeline.jpg)

**Blender renders everything that is 3D or lit**, because the look depends on true global illumination (the day/night bounce pulse), volumetrics through dust, real depth of field, paper translucency, and light groups. A WebGL renderer cannot match these well. This replaces v1's Three.js plan.

**Remotion draws everything that is 2D and assembles the film:**
- the painted void plate
- **the chalk contour of the drawn strip** (from Blender's exported edge polylines, masked by Blender's `flat` AOV)
- the ember halation
- grain and vignette
- the timing of all 2D elements, read from the same `timeline.json`

**This split is the meaning of T2 made literal.** A drawn line lives in the 2D engine, and light lives in the 3D engine. The lift-off is where the strip passes from one to the other.

## 24. Project structure

Items marked ✅ exist now. 🟡 means partly built. Items marked ⬜ are planned and must be created by the implementer.

```
projects/safar-al-takween/
├── README.md                                   ✅ project index
├── assets/
│   ├── fonts/Amiri-Regular-arabic.woff2        ✅ (+ Bold, latin and latin-ext subsets, Amiri-OFL.txt)
│   └── scans/                                  ⬜ production scans (large files outside git or in LFS)
├── exp01-kuwwirat/
│   ├── ART_DIRECTION.md                        ✅ this document
│   ├── spec/                                   ✅ timeline · camera · world · palette · passes (.json)
│   ├── storyboard/                             ✅ panels/, panels.json, contact-sheet, diagrams/, palette, typography/, tools/
│   └── tools/
│       └── make_word_mask.js                   ✅ Chromium → 8192 px word and letter masks (no sukūn)
├── blender/                                    🟡 M0–M2 built: skeleton, maths, tests, camera review, word relief, caches, grey-box stills
│   ├── BLENDER_VERSION                         ✅ "5.3.x" (pin)
│   ├── exp01.blend                             ⬜ GENERATED by build_scene.py (git-ignored; commit only once approved)
│   ├── review/                                 ✅ camera_table.md, camera_path.{csv,svg,jpg}, strip_preview.{svg,jpg}, build_report.json
│   ├── scripts/
│   │   ├── build_scene.py                      🟡 units, frames, colour, Cycles, camera bake, lamp and exposure, collections, word displacement, strip/ball/ember/dust from the caches, view layers ✅; final materials, compositor outputs ⬜
│   │   ├── spec_io.py · timeline_math.py       ✅ spec loading, Y-up → Z-up, curves identical to the JS helpers
│   │   ├── camera_math.py                      ✅ the camera path per frame
│   │   ├── strip_math.py                       ✅ W, C, G, T, L, R, lift, dust: pure numpy, unit-tested
│   │   ├── cache_io.py                         ✅ PC2 and JSON writers (deterministic)
│   │   ├── review_m0.py · svg_to_jpg.mjs       ✅ the M0 camera table and plots
│   │   ├── render_greybox.py · review_m1.py    ✅ EEVEE stills of the built scene at the review frames (checked against the maths); M1 sheet and K6 overlay
│   │   ├── bake_strip.py                       ✅ → cache/strip.pc2, strip_L.json, sphere_rotation.json, ember_curve.json, T_trail
│   │   ├── bake_dust.py                        ✅ → cache/dust.pc2, dust_attrs.json
│   │   ├── review_m2.py                        ✅ M2 gate numbers, motion plot, contact sheet
│   │   ├── heightmap_from_mask.py              ✅ → textures/T_word_height.png (16-bit), T_word_envelope.npy
│   │   ├── export_contour.py                   ⬜ → remotion/public/exp01/blender/vNNN/contour/contour_####.json
│   │   ├── export_camera.py                    ⬜ → camera.json (QA)
│   │   └── tests/                              ✅ test_strip_math · test_camera_math · test_timeline_math · test_bounce
│   ├── cache/                                  ✅ generated by the bakes, about 75 MB (git-ignored)
│   └── textures/                               🟡 word masks and height map (generated, git-ignored), envelope ✅; prototypes A1–A5, then scans ⬜
└── remotion/                                   🟡 M0 built (animatic); Exp01Kuwwirat at M3
    ├── package.json · tsconfig.json · remotion.config.ts · .gitignore   ✅
    ├── scripts/sync-assets.mjs                 ✅ copies storyboard JPEGs + Amiri subsets into public/ (runs before studio/still)
    ├── scripts/review-stills.mjs               ✅ renders the review frames listed in storyboard/panels.json as stills
    ├── public/exp01/
    │   ├── panels/                             ✅ synced copies of the storyboard JPEGs (git-ignored)
    │   ├── void-plate.jpg                      ⬜ A8
    │   └── blender/vNNN/{world,volume,ember,matte,mist,contour}/   ⬜ (git-ignored; written by Blender)
    └── src/
        ├── index.ts · Root.tsx                 ✅ registers Exp01Animatic (Exp01Kuwwirat added at M3)
        ├── spec.ts                             ✅ imports ../../exp01-kuwwirat/spec/*.json and storyboard/panels.json
        ├── lib/ curves.ts ✅ · fonts.ts ✅ · cadence.ts ⬜ · seeded.ts ⬜
        └── exp01/
            ├── Animatic.tsx                    ✅ storyboard panels held at their frames + beat/ḥaraka/curve HUD
            ├── Exp01.tsx                       ⬜ layer stack (§26.4)
            └── layers/ VoidPlate · PassLayer · Halation · Contour · Grain · Vignette
```

## 25. Blender requirements

### 25.1 Version and environment
- **Blender 5.3.x**, pinned in `blender/BLENDER_VERSION`. If the studio standard is an LTS release, it must still support AgX, light groups, shader AOVs, and the Mesh Cache modifier. Verify this at M0.
- No third-party add-ons. Python uses Blender's bundled numpy only.
- Run everything headless and scripted:
  ```
  blender -b -P blender/scripts/build_scene.py -- --spec exp01-kuwwirat/spec --out blender/exp01.blend
  blender -b blender/exp01.blend -P blender/scripts/bake_strip.py -- --spec …
  ```
  The scene must be **rebuildable from the spec**. Hand edits are allowed only for look-dev, and they must be written back to the spec or the build script.

### 25.2 Scene settings
- **Units:** Metric, unit scale 1.0, so **1 m = 1 r**. Do not use real-world scale. Volume density and DOF are tuned in r units.
- **Frames:** start 0, end 335, 24 fps (fps_base 1).
- **Output:** 1920 × 1080 at 100%.
- **Camera:** sensor 36 mm wide, sensor fit Horizontal.
- **Colour management:**
  - Display: sRGB
  - View: **AgX**
  - Look: None
  - Exposure: set at M1, then frozen
  - Gamma 1.0
  - **White balance (M3): 3400 K** (`world.lamp.viewWhiteBalanceK`). The palette tokens are how lit surfaces look; used as albedos under a `LAMP`-coloured light they were tinted twice (look-dev saturation 0.81–0.90 against the storyboard's 0.35–0.41). 3400 K brings it to about 0.42 and the lamp still reads warm; 3200 K read grey. Display-side only. Grey builds keep the M1/M2 view.
  - Linear Rec.709 working space
- **Cycles:**
  - GPU (OptiX, HIP, or Metal).
  - **Final:** adaptive sampling with noise threshold 0.01, max 1024 samples, denoiser OpenImageDenoise with albedo and normal passes.
  - **Look-dev stills:** 128 samples.
  - Light paths: total 8, diffuse 4, glossy 4, transmission 8, volume 2. Clamp indirect 6. Caustics off.
  - Volume step rate 1, max steps 1024.
  - Seed: animated (this is deterministic per frame).
  - **Film transparent:** on.
- **Motion blur:** on, shutter 0.5. Disable it per object on the strip, sphere, and dust (stop-motion), so the camera alone blurs.
- **EEVEE** is allowed only for grey-box stills at M1 and M2.

### 25.3 Collections and naming
- `CAM`: the camera `CAM_main`, with per-frame baked keys.
- `LIGHT`: `L_lamp`, and `L_bounce` (the fallback, disabled by default).
- `CLAY`: `GEO_clay_word` (fine grid) and `GEO_clay_far` (coarse).
- `STRIP`: `GEO_strip`, with a Mesh Cache modifier reading `cache/strip.pc2` (frame start 0, no interpolation).
- `SPHERE_FX`: `GEO_ember` (seam tube).
- `DUST`: `GEO_dust_points` (Mesh Cache), plus `GN_dust_instances`.
- `AIR`: `VOL_air`.
- Materials and textures: `M_` and `T_` prefixes, as in §19.

### 25.4 View layers, passes and outputs (contract: `spec/passes.json`)
- **`VL_world`:** everything except `AIR`. Passes: Combined, Mist, light groups `LG_lamp` and `LG_ember`, AOV `flat` (value).
- **`VL_volume`:** `AIR` included, and every solid collection set to **holdout**.
- **Compositor File Output nodes** (Blender's `####` gives `0000`–`0335`):
  - `world_####.png`: the `LG_lamp` image with Combined alpha, RGBA 8-bit, view transform applied.
  - `volume_####.png`, `ember_####.png`, and `matte_####.png`. The matte is the `flat` AOV after a 3 px dilate.
  - `mist_####.png`.
  - Plus one **multilayer EXR** (half float, DWAA) per frame as the master.
  - Output root: `remotion/public/exp01/blender/v<NNN>/` (versioned; git-ignored).
- **Data:** `export_contour.py` projects the strip's two edge polylines (sampled every 0.1 r, flat and lift-off parts only, points outside the frame dropped) with `alpha = 1 − smoothstep(0, 0.8, lift)` → `contour_####.json`.

### 25.5 Determinism and QA
- No `random` without a seed, no simulation caches, no wall-clock values. Rendering frame N alone must equal frame N from a sequence.
- `tests/test_strip_math.py` checks:
  - path continuity (no kinks above 2° between segments)
  - `T` length equal to `S_total` (±0.5%)
  - `lift` within [0, 1]
  - seam normal equal to +Y by f252
  - byte-identical caches across two runs
  - (M3) the on-clay lift bound is 1e-4, not 1e-9: a point 0.0006 r from the contact lifts 2.9e-6 at f110
  - plus: segment lengths within 3% (no stretch), the free span stays outside the sphere, the contact constraint while winding, the settle without a pop, the world still after f252, dust counts and capture times, and frame N alone equals frame N in a sequence
- `tests/test_camera_math.py` checks keys hit exactly, the final view straight down with up −Z, orthonormal rotations, and no jumps. They also check that speed and zoom rate are continuous through every key.
- `tests/test_bounce.py` (M3) checks the bounce bake: one value per frame, 0 before the ball, mean 1 over B3, still after f252, a real pulse (swing > 1, at least 10 alternations), and the cache is current. It also checks the strip paint matches `S_total` and is deterministic.
- `tests/test_timeline_math.py` pins the curves to values computed by the JavaScript helper, so Blender and Remotion share one timing.
- Run: `python3 -m unittest discover -s blender/scripts -t blender/scripts` (numpy only), or with Blender's Python.
- Stills only, at the review frames (§27): `blender -b blender/exp01.blend -f 228`. **Do not render with `-a` until the user approves.**

## 26. Remotion requirements

### 26.1 Project
- `projects/safar-al-takween/remotion/`, self-contained. Do not change the root `package.json`.
- **Dependencies (pinned):** `remotion` 4.0.550, `@remotion/cli` 4.0.550, `react` ^19, `react-dom` ^19. Development: `typescript` ^5.6, `@types/react` ^19.
- **No** `@remotion/three` or three.js. 3D now comes from Blender.
- **Scripts:** `studio`, `typecheck`, and `still` (one frame). **No full-render script** until approval. *(Approved at M5: `render:exp01` renders `Exp01Kuwwirat` to `out/exp01_kuwwirat.mp4`, H.264, CRF 16, yuv420p.)*

### 26.2 `remotion.config.ts`
- Browser: `process.env.SAFAR_BROWSER`, falling back to `/opt/pw-browsers/chromium_headless_shell` if it exists (the pattern from the motion-graphics engine). No versioned hard-coded path.
- `setVideoImageFormat('png')`, `setOverwriteOutput(true)`. No WebGL settings are needed.

### 26.3 Compositions
| ID | Size, fps, frames | Purpose |
|---|---|---|
| `Exp01Animatic` | 1920×1080, 24, 336 | **Timing review in Studio:** each storyboard panel is held from its frame until the next panel, with a beat, ḥaraka, and frame HUD. Built at M0, so the director can feel the timing before any 3D exists. |
| `Exp01Kuwwirat` | 1920×1080, 24, 336 | The final assembly from Blender passes plus 2D layers. Prop `passVersion` (for example `"v003"`). Prop `strict` (default true): **`cancelRender` if any pass frame is missing.** With `strict` false, Studio shows a labelled placeholder per missing layer instead. |

### 26.4 Layer stack (bottom to top) and rules
1. **VoidPlate:** a static image (A8), or procedural SVG noise.
2. **PassLayer `world`:** `<Img src={staticFile(\`exp01/blender/${v}/world/world_${pad4(frame)}.png\`)}>`. Remotion's `<Img>` waits for the image to load.
3. **PassLayer `volume`:** `mixBlendMode: 'screen'`.
   - **HorizonLift** *(added at M4)*: the clay beyond the lamp renders opaque and near black, under a void that the air lights to about 26/255: a hard dark band at the horizon. With no mist pass, a soft band at the horizon is lightened (`mixBlendMode: 'lighten'`) to the sky's own colour, from `horizon.json` (`blender/scripts/export_horizon.py`, measured per frame off the world and volume passes). Anything brighter than the sky is left as it is.
4. **PassLayer `ember`:** `mixBlendMode: 'plus-lighter'`. Plus **Halation:** the same image with `filter: blur(24px)`, opacity 0.3, `plus-lighter`.
5. **Contour:**
   - Load `contour_####.json` with `delayRender`/`continueRender`, and `cancelRender` on error.
   - Draw each edge as SVG paths in `LINE_CHALK`, about 2.1 px wide, with per-segment opacity = point alpha × `contourBoil.globalOpacity(f)`.
   - Boil through `feTurbulence`/`feDisplacementMap`, with seed variant `Math.floor(frame / 2) % 3`.
   - Mask with `matte_####.png` (CSS `mask-image`, luminance). *(M4: no matte is rendered. `export_contour.py` gives alpha 0 to every point the ball hides from the camera, by a ray–sphere test.)*
6. **Grain:** SVG `feTurbulence`, seed `Math.floor(frame / 2)`, opacity 0.05–0.07.
7. **Vignette:** radial gradient, heavier at the bottom.

**Engineering rules:**
- Every value is a pure function of `useCurrentFrame()`. Never use `Math.random`; seeds come from `random()`.
- Curves are read from `spec/timeline.json` (monotone cubic), through the same helper that `build-storyboard.js` uses.
- `spec.ts` imports the JSON files from `../../exp01-kuwwirat/spec/`. If the bundler refuses a path outside the project, add a `prestudio` script that copies the spec in **read-only**, so there is never a second, hand-edited copy.

### 26.5 What may be run before approval
- `npm run studio`, `npm run typecheck`.
- `npx remotion still src/index.ts Exp01Kuwwirat out/stills/f228.png --frame=228` at the review frames only.
- **No `remotion render`**, of either composition, until the user approves.
- *The user approved the full render at M5 («كمل الباقي وسوي الفديو»).*

## 27. Milestones and approval gates

| M | Work | Gate (director approves before the next milestone) |
|---|---|---|
| **M0** | Remotion scaffold + **`Exp01Animatic`**. Blender `build_scene.py` skeleton (units, frames, colour, camera bake from spec). `strip_math.py` and its tests. | Timing felt in the animatic. The camera path reviewed as a printed table and plot. |
| **M1** | **Grey-box (EEVEE stills):** clay with the word height map, a placeholder sphere at S, the camera rig, and the lamp with its shadow | Composition at all review frames. **Shadow constraint met.** Word legible at K6. Sphere exactly at the sukūn position. |
| **M2** | Strip and motion: caches baked, orientation, seam settle, dust. Grey materials. | The winding reads as being around **nothing**. The seam lands level by f252. Nothing pops. All travel is right to left. |
| **M3** | Cycles look-dev: all materials, volume, ember, bounce pulse. Compared against the reference shoot. *(The user chose to start M3 without the shoot.)* | The look, at the review frames |
| **M4** | Remotion assembly, using Blender passes rendered **only at the review frames** | T2 contour handover is pixel-accurate. Halation. Grain. The ring reads at f333. |
| **M5** | Polish. Grade. *(The A/B of the winding's cadence was done early, at M2.)* | **The user explicitly approves a full render.** Only then: Blender `-a`, and a Remotion render. |

**Review frames:** `0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333`. These match panels P01–P12.

**M0 status:** the Remotion animatic, `build_scene.py` (verified headless with bpy 5.3.1: the baked camera matches `camera_math.py` to 3.5e-7), `strip_math.py` and 33 tests (all pass) are built, and the camera eases are retuned. The camera table and plot for the gate are in `blender/review/`. `strip_preview.jpg` shows the strip maths through the camera at the review frames, as a wireframe diagram, not a render.

**M1 status (grey-box, EEVEE stills at the 12 review frames only; `blender/review/m1/`):**
- **Shadow constraint: met.** At 30° azimuth the sphere's shadow (penumbra included) lies 2.7 r clear of the word, to the lower-left. The azimuth is unchanged.
- **Word legible at K6: met, after a lamp change.** Aimed at S with a 30° cone, the spot left the kaf and the wāw in the dark at K6. It is now aimed at the word's centre, with a 44° cone and blend 0.5. Exposure is set and frozen at 280 kW.
- **Sphere exactly at the sukūn: met, after a registration change.** From K6 the sphere's centre, 1.15 r up, appeared 0.28 r up-left of the sukūn printed on the clay. The word is now typeset 0.29 r up-left, at the clay point under the sphere's apparent centre (§19.2). `k6_overlay.jpg` measures the offset at 0.00 r.
- **Composition:** it holds at all 12 frames, with three items carried forward:
  - B3 and B4 (f228, f250): lit only from behind, the sphere's front is dark against the void and its silhouette reads only as a rim. The bounce (§18) and the volume are expected to fix this; check at M3.
  - The ember tube is half hidden by the strip's cupped edges, so from above the ring reads dashed (f312). At M3 the emitter goes on the edge itself.
  - Lamp at f333: the dim leaves the word visible, which the panel does not. This is a grade decision for M4.
- In the low frames (f0–f114) the diacritics read as soft hollows near the lens, not as the long ravines the panels sketched. That is the true word at a grazing angle; the panels exaggerated.

**M2 status (strip and dust caches, grey materials; stills at the 12 review frames only; `blender/review/m2/`):**
- **Caches:** `bake_strip.py` and `bake_dust.py` bake with numpy alone, in a few seconds. The scene reads them through Mesh Cache modifiers, and the ball's turn is constant keys on `S_pivot`. Before each still, `render_greybox.py` checks the evaluated strip against `strip_math` (error 1.9e-6 r), the seam against its reference edge (0.0), and the dust count (3,200).
- **Winding:** 7 wraps, on ones (the user's choice after the motion test below). The strip is 47.9 r long (46.1 r since M3, §20.1).
- **Winding around nothing: met.** No strip layer comes closer to S than the innermost wrap (0.82 r), and no dust closer than 0.85 r. Through f190 a ray from the camera through S hits nothing; from f228 it meets the strip's own outer layer about 1 r before S.
- **Seam level by f252: met.** The tilt falls 74° at the tuck (f228), 34° (f232), 7.6° (f240), 1.1° (f248), to 0° at f252, without overshoot. Nothing moves after f252.
- **Nothing pops: met.** No strip update is more than three times its neighbours. The peel and the tip breath hold their odd frames. The ball turns at most 61° a frame (f211), against 152° per update with 9 wraps on twos. Landed dust rides the turning ball at up to 1.1 r a frame; free dust moves at most 0.015 r a frame.
- **Motion test (approved; f168–240, 480x270, 4 samples; `blender/review/m2/motion_test/`):** A (9 wraps on twos, as first built), B (9 wraps on ones) and C (7 wraps on ones), side by side in `motion_test.mp4`, with one MP4 each and a filmstrip of f206–217. **The user chose C.** Lit from behind, the ball is mostly dark, so its turn reads only in the lit crest on its right; re-judge the speed once the bounce (§18) lights its front at M3.
- **Right to left: met in the large, weak in one place.** The tail travels leftward 100% of the time once it moves (B1 shows 50%, the vertical breath). Free dust 95%. The top of the ball 85% (84% in B3; it was 74% on twos). Dust in flight 78%, and only 68% in B2, where the first grains rise from the right side up to the ball. Check this by eye at M3.
- **Cadence:** §11 governs: the peel and the tip's breath on twos; the winding, the settle after the tuck, the dust and the camera on ones (§20.8).
- **Gather ease:** dust no longer snaps from rest. The outCubic ease was replaced with `gather`, cubic-bezier (0.35, 0, 0.15, 1).
- **Carried forward to M3:** the ember gain (40) is a placeholder. The dark front of the ball against the void in B3 and B4 (M1) is still open.
- **Re-checked at M3, after the planar last wrap (§20.1):** the gate still holds. The ball turns at most 59.1° a frame (f212). No strip pops. The seam's tilt falls monotonically from 90° at the tuck (f228) to 0° at f252, and nothing moves after. No strip comes closer to S than 0.82 r, no dust than 0.85 r. Right to left: the top of the ball 86%, dust in flight 78% (68% in B2), free dust 95%, the tail 100%. `m2_gate.json` has these numbers; the grey stills and the motion test in `review/m2/` were rendered before the change.

**M3 status (Cycles look-dev, CPU, 128 samples, 960x540; stills at the 12 review frames only; `blender/review/m3/`). Started without the reference shoot, at the user's choice:**
- **Colour: met.** The brightest 40% of each frame has a saturation of 0.41–0.46 (storyboard 0.35–0.41), against 0.81–0.90 before the white balance (§25.2).
- **Ball front in B3 and B4: met.** `L_clay_fill` (§18) lights the front, and the ink and paper read at f190–f250.
- **Bounce pulse: met, through the fallback.** Over B3 the baked pulse swings 1.98× its mean with 27 alternations. On the clay under the ball it reads 57 of 255 at the trough (f205) and 77 at the peak (f228).
- **Ember: met.** At f312 and f333 the seam ring is closed, level and glowing, with the sukūn's shadow lower-left.
- **Open, for the director:**
  1. The beam: with the air low and near (§18) there is no lit wall left, but no visible shaft either. The storyboard's warm band from the right is missing.
  2. The lit clay in B3 to K6 is much brighter than the panels, which keep the land dark and the ball the brightest thing. This is exposure or the lamp's aim (M1 froze both), or the M4 grade.
  3. The ink reads brown-black under the lamp, not the panels' navy. A cool split in the M4 grade, or a bluer ink albedo.
  4. The ball shows its inside through gaps between the wraps (f228, f250); the panels draw a closed ball. This is geometry (wraps and strip width), not the look.
  5. In B0–B2 the tail reads as a thin pale line at the grazing angle; the ink stretches hardly show.
- *The user had no notes on these five and asked for the film (M4, M5). They stand as they are in v001.*

**M4 status (Remotion assembly; `remotion/src/exp01/Kuwwirat.tsx`):** the stack of §26.4, read from all 336 frames of the passes, not only the review frames, because the full render was approved at the same time. Deviations from the contract:
- **Passes at reduced quality, to fit 4 CPU cores** (`render_passes.py`): world and ember at 960x540 (50%), volume at 480x270 (25%), all upscaled by Remotion to 1920x1080. 32 samples for the world, 16 for the volume and the ember, adaptive, OIDN denoised. Motion blur on (shutter 0.5). 23.7 s a frame on average (17 s before the ember, 31 s after), 2.21 h in all (`render_report.json`).
- **No matte and no mist pass.** The contour is occluded by the ball analytically (§26.4, 5). The far ground's dark band is lifted in Remotion (§26.4, HorizonLift).
- **Contour:** 336 JSONs, 23,362 points; two edges from f0 to f150, none from f228 (all of the strip is wound).
- Stills checked at f3, f72, f114, f240 and f312: the strip, the dust, the wound ball with its ember and halation, and the ring on the sukūn.

**M5 status (the film v001; approved by the user):** `npm run render:exp01` rendered `Exp01Kuwwirat` in about 2 min: 1920x1080, 24 fps, 336 frames (14.00 s), H.264, CRF 16, yuv420p, 13.5 MB, no audio. A copy is committed as `exp01-kuwwirat/film/exp01_kuwwirat_v001.mp4`, with a 12-frame strip (`filmstrip_v001.jpg`, every 28th frame). No grade pass was made beyond M3's look: the five open look items above stand in v001.

**v002 status (the film v002; asked for by the user, «سوي نسخة v002 وصلّح النقاط الخمس»):** the five open items above, fixed at the source rather than in a grade. The same pipeline and contract as v001: all 336 frames re-baked, re-rendered and re-assembled, `passVersion: 'v002'` in `Root.tsx`. Passes 22.7 s a frame on average, 2.12 h in all. The film is 1920x1080, 24 fps, 336 frames (14.00 s), H.264, CRF 16, 7.8 MB, no audio, committed as `exp01-kuwwirat/film/exp01_kuwwirat_v002.mp4` with `filmstrip_v002.jpg`.
1. **The beam:** the air is a horizontal band behind the action, toward the lamp (§18): 1.6–3.8 r above the clay, 3–26 r behind, density ×3.5. In B3 and B4 it reads as a warm band behind the ball, brightest to the right, with dark between it and the horizon. In B0–B2 the camera is lower and farther back, so the band sits in the upper quarter of the frame rather than behind the strip. It fades out over f270–300, so the word stays clean from above.
2. **The lit clay:** clay albedo ×0.55 and Specular IOR level 0.15 (§19.1). Most of the brightness was grazing sheen from the backlight, not the albedo. The ball is now the brightest thing in B3 to K6, and the word still reads at K6.
3. **The ink:** `inkAlbedo` #22367C (`world.json`), navy under the warm lamp.
4. **The closed ball:** the strip is 0.8 r wide (was 0.5). Over the wound path the ball is 0% open (4.3% at 0.5 r). On the ball each section bends to the sphere (§19.3, Section), so a wider band stays in its own layer. `tests/test_closed_ball.py` checks both.
5. **The tail in B0–B2:** with the wider strip it reads as a band, and the ink starts at the tip (`tipPaperR` 0.4 r), because only s 0–8 r is in view before the lift.
- Contour v002: 336 JSONs, 23,337 points. Horizon v002 re-exported from the v002 passes. Stills checked at f40, f114, f190, f250 and f312.

---

# PART VI: VERIFICATION

## 28. Audit against the four checks

### Check 1: does every storyboard shot have a clear artistic purpose?

| Beat | Purpose (one line) | Verdict | v1 → v2 |
|---|---|---|---|
| B0 | The undefined state; teach the viewer to look; the first form is 1D | ✅ | Unchanged in idea; backlit hairline now motivated |
| B1 | The journey and the deception of scale; writing lying on the page (ḍamma) | ✅ | **Strengthened:** v1 was mostly exposition ("follow the strip"). It now carries the scale lie, the ḍamma, and the contour fading in "as we come to see it". |
| B2 | Birth: breaking from the ground (kasra), the first ring around nothing | ✅ | Unchanged in idea; now tied to T2 and T3 |
| B3 | Labour and accumulation, days passing, the verb completing (shadda → fatḥa) | ✅ | **Strengthened:** v1 risked a CG spin-up spectacle. The ground pulse of days passing, the heavy hand-turned inertia, and the tuck as the emotional peak now give it purpose. |
| B4 | The held breath; the horizon of ember (preparing T4) | ✅ | **Strengthened:** the seam now settles level, rhyming with B0 and setting up the reveal |
| B5 | Revelation by scale inversion; the sphere is the sukūn; the ring is the last light | ✅ | **Corrected:** v1's sphere would have read as a dot (ث). See Check 4. |

### Check 2: are the 2D/3D transitions visually meaningful, not merely technical effects?

All four transitions in §5 have a stated meaning, a construction, a failure mode, and a test.

| Transition | Meaning | Status in v1 |
|---|---|---|
| T1 Line → Plane | Attention creates dimension | Present, but unstated |
| T2 Drawing → Body | Idea → being; also the handover between engines | Present; now literal (Remotion draws, Blender lights) |
| T3 Flat → Deep space | Space is formed together with the sphere | **New** |
| T4 Line → Ring, Volume → Point | The horizon is the sukūn; creation was a diacritic | **New.** This also solves the legibility problem. |

v1's *simulated* depth of field (pre-blurred mip levels and fake circles of confusion) is replaced by real DOF in Cycles. The only 2D layers left are those with a job: the void plate (depth before space exists), the drawn contour (T2), grain, and vignette.

### Check 3: does each shot have specific camera, lighting, material and animation directions?

Each shot card in §15 has Camera (key, lens, distance, f-stop, ease), Lighting (level, direction, behaviour), Materials (state), and Animation (frame-exact), plus 2D/3D, engines, must-nots, and review frames. These are backed by machine-readable values in `spec/*.json`. ✅

### Check 4: does it remain poetic, experimental and emotionally powerful?

- **Poetic:** the structure comes from the word itself: the ḥarakāt score, the sukūn as the ending, and the passive voice honoured. The three rhymes give it formal unity.
- **Experimental:** a single shot through five dimensional states; two engines meeting at the moment of lift-off; scale inversion; a vowel mark as the protagonist.
- **Emotional:** a curve that peaks at the tuck, releases in revelation, and ends in suspension (§4).
- **Risks found and fixed during this audit:**
  1. **Legibility:** a solid sphere at the sukūn reads as a third dot (ت → ث). Fixed by the ember ring and the seam settle.
  2. **Lamp side:** v1's lamp at screen-left would have thrown the sukūn's shadow across the fatḥa and the rāʾ, and lit the shaft left to right. It is now at screen-right and behind: a right-to-left shaft, a backlit hairline, and the shadow falling into empty clay.
  3. **Scale:** v1 guessed the word at about 40 r wide. Measured, it is 25.4 r × 18.9 r, and all camera keys were recomputed.
  4. **Occlusion:** v1 described the foreground as raised "ridges" and "dunes". Raised letters would hide the strip from the low camera, so the letters are now explicitly **impressed**, and read as ravines and slivers of lit wall (§7, `world.json → word.whyImpressed`).
  5. **Blender cannot shape Arabic.** This is now a hard rule (§12).

## 29. What changed from v1

- **Pipeline:** Three.js inside Remotion → **Blender (3D) plus Remotion (2D and assembly)**, with a file contract (`spec/passes.json`).
- **New:**
  - the ḥarakāt score
  - the emotional curve
  - the four transitions
  - the three rhymes
  - the lens progression (T3)
  - the ground pulse
  - the seam settle and ember ring (T4)
  - the contour fade-in
- **Corrected:**
  - the lamp's side and azimuth
  - the sphere's height (1.4 → 1.15 r)
  - the word's scale and mark positions (measured)
  - all camera keys
  - the shadow constraint
- **Added assets:** 12 panels, a contact sheet, a timing score, a pipeline diagram, a palette sheet, a typography check, five spec JSON files, the generator script, and the bundled Amiri font.

## 30. Acceptance criteria

The prototype succeeds only if every answer is yes:

- [ ] Before the reveal, does it feel cosmic and yet clearly made of clay and paper?
- [ ] Does it avoid every anti-reference (§14)?
- [ ] Is it clear that the sphere is **wound** from one strip, and that the first ring winds around **nothing**?
- [ ] T1: does P02 read as "a line of light"?
- [ ] T2: does the contour vanish exactly at the moving lift-off, rather than through a global cross-fade?
- [ ] T3: does space feel as if it opens, with no visible zoom?
- [ ] T4: does the ember horizon open into a ring during the crane?
- [ ] Does night visibly wind over day, and does the ground pulse while it happens?
- [ ] Does all travel, including the light and the shadows, go right to left?
- [ ] Is there one lamp, with the ember as the only other light?
- [ ] Is B4 absolutely still (only flicker and ember breath)?
- [ ] **At the K6 hold, does an Arabic reader read كُوِّرَتْ (not كوّرث), with the sphere unmistakably the sukūn?**
- [ ] Does the sukūn's shadow fall into empty clay?
- [ ] Is the ring the last light, ending in darkness with no title?
- [ ] Is every frame deterministic, in both Blender and Remotion?
- [ ] Is the Archive Desk app unchanged and working (`npm start` at the repository root)?

## 31. Open decisions

These are for the director and producer. The defaults are in bold.

1. **Aspect ratio: 16:9.** A 9:16 version needs a re-composed K6, because the word is horizontal.
2. **Calligraphy: Amiri for the prototype**, or a commissioned reed-pen naskh for production.
3. **Physical reference shoot: recommended before M3.**
4. **Duration: 14.0 s.** B4 can grow to 1.75 s (14.5 s total) if the stillness needs more room.
5. **Winding cadence: decided at M2: 7 wraps, on ones** (motion test, `blender/review/m2/motion_test/`).
6. **Dragged trail: kept.** It can be removed if it reads as too literal.
7. **Blender version: 5.3.x**, or the studio's LTS if it meets §25.1.

---

*End of document. Do not continue to the next line of the poem. Nothing has been rendered.*
