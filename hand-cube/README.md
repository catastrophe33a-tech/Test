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

`npm run tracker` brings the tracker files, which are not in git. `npm test` checks the shape, gestures and voice orders. `npm run look` and `npm run voice` open the page in Chromium; `node test/camera.cjs film.mjpeg round|face out.png` plays a film of hands through the real tracker.
