# الأرض بإيدك

A page that opens the camera and puts a 3D Earth between your hands. An experiment on its own, apart from `hand-cube`. Live copy: https://claude.ai/artifact/21USF7UFkz1P7jrWkr73U7 (private to its owner).

Open link, no account needed, once GitHub Pages is on for this branch: https://catastrophe33a-tech.github.io/Test/hand-globe/page/ (the empty `.nojekyll` at the root is for it).

- Pinch with both hands, bring them together, then part them: the Earth appears.
- Both pinches move and resize it.
- One pinch, and two raised fingers of the other hand: it turns the way they move, then slows down by itself.
- Without a camera it works by touch.
- «شجرة الكرسمس» (or `#tree` at the end of the link) puts a tree with blinking lights there instead: one pinch moves it, the wrist tilts it, two pinches resize it, two raised fingers spin it.

## Why it is quick on a phone

- The camera (640 × 480) shows in a plain `<video>`. No script draws it.
- Two helper threads, one tracker each, follow one hand each. One tracker reads two hands one after the other. On the same film in the cloud Chromium: 37 ms a reading and 24 readings a second here, 71 to 76 ms and 12 in `hand-cube`.
- The tracker runs on the processor, so that it does not compete with the screen for the graphics chip. The «السرعة» button shows the numbers and can switch to the chip, to compare on a real phone.
- The Earth is drawn in a small square only when it turns. Moving and resizing it is a CSS transform. If the screen falls behind while it turns, it is drawn smaller.

A smaller picture for the tracker, and tasks-vision 1.5.0, were timed too: neither was quicker.

| File in `page/` | What it does |
|---|---|
| `control.js` | Gestures and movement |
| `globe.js` | Draws the Earth (WebGL 2) |
| `tree.js` | Builds and draws the Christmas tree |
| `worker.js` | One hand tracker on a helper thread |
| `app.js` | Camera, touch, words, speed numbers |

`npm run tracker` brings the tracker's two big files, which are not in git; without them the page gets them from jsDelivr and Google. `npm test` checks the gestures. `node test/camera.cjs film.mjpeg` plays a film of hands through the real tracker.

Gestures and the pinch limits (0.35 and 0.50) follow [chrisoh-zip/3d-globe](https://github.com/chrisoh-zip/3d-globe); the code here is new. Day and night pictures: NASA Blue Marble and city lights, from the copies in the `three-globe` package. Tracker: MediaPipe, Apache 2.0.
