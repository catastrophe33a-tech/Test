# مكعب بإيدك

A page that opens the camera, follows your hands and lets you hold a 3D cube. Live copy: https://claude.ai/artifact/2yhX86k7XXoqbs9NmFaC2e (private to its owner).

- Right pinch: hold, move, turn. Left pinch: round the edges, or pull a face inward (the «سحب وجه» button). Both: resize.
- Voice (Chrome): كبّر، وجه ثلاثة، اسحبه لجوه عشرة ملم، اخرم وجه واحد، دوّر الحواف، لفه يمين، تراجع، اطبع.
- «اطبع» opens the printer sheet: size, material, which face lies down, and an STL file in millimetres.
- Without a camera it works by touch or mouse.

| File in `page/` | What it does |
|---|---|
| `shape.js` | The solid, its hollows, volume and STL |
| `core.js` | Hand gestures, movement, drawing |
| `voice.js` | Spoken sentence to order |
| `print.js` | Printer sheet |
| `app.js` | Camera, tracker, buttons, voice |
| `track.js`, `worker.js` | Hand tracker on a helper thread |
| `chip.js` | Second hand reader, on WebGPU |
| `smooth.js` | Keeps the picture smooth: counts, weak light, choice of reader |

`npm run tracker` brings the tracker files, which are not in git. `npm test` checks the shape, gestures and voice orders. `npm run look` and `npm run voice` open the page in Chromium; `node test/camera.cjs film.mjpeg round|face out.png` plays a film of hands through the real tracker.

Speed: `node test/lag.js` tells how far the cube trails the hand and how long a pinch takes to be felt, with a made-up hand; `node test/speed.cjs film.mjpeg [cpu]` times the real tracker. The tracker follows a lone hand with a one-hand tracker, because the two-hand one searches the whole picture for the second hand every time and takes twice as long.

Smoothness on a phone: Chrome on Android lets the camera drop to about 15 pictures a second in weak light, whatever frame rate the page asks for. `smooth.js` then sets a 30 ms exposure and more ISO, where the phone allows it, and gives the camera back if that does not help. If the screen stutters while the graphics-chip reader runs, the processor reader gets a turn and the better one is kept for the next visit. The «السرعة» button shows the real numbers of the device. `node test/weak-light.cjs film.mjpeg` and `node test/jam.cjs film.mjpeg` play both cases with a made-up phone; neither replaces a try on a real one.

Second reader: [WebGPU Vision](https://github.com/Sonified/webgpu-vision) (MIT) follows the hand on the graphics chip; MediaPipe still finds it. The page fetches it (4 MB) after a few smooth seconds with a hand up, times it on the device, and keeps it only if it is quicker, sees the same hand and does not hold up the screen. The choice is remembered. `node test/agree.cjs <folder of photos>` compares what both see; `node test/web.cjs film.mjpeg slow|stay` runs it in the page. Its speed on a phone cannot be measured here.
