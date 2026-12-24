# Building office ad

A 19-second vertical ad (1080 × 1920, 60 fps) in Arabic for a real estate and building office. A line drawn under the first sentence becomes a floor plan, then a brick house, then a lit home with an open door.

The house is an illustration, not a real project.

## Change the name and phone

1. Edit `config.json`.
2. Run `npm install` once.
3. Run `node render.mjs`, `python3 mix.py`, then `sh finish.sh`. The first full render takes about 5 minutes.

If only the name or phone changed and `work/` still exists, use `node render.mjs --last` and `sh finish.sh`.

Needs Node, Playwright with Chromium, Python with NumPy, and FFmpeg. `node render.mjs --serve` prints an address for a live preview without sound.

## Credits

- Music: "Happy Beats / Business Moves Vol. 1" by Sascha Ende, [ende.app](https://ende.app/en), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Edited: a 19-second excerpt, faded and mixed with sound effects. **Put this credit in the post's caption: "Music: Sascha Ende, ende.app (CC BY 4.0)".**
- Sound effects: [Kenney](https://kenney.nl/), CC0. Pen and air sounds are generated in `mix.py`.
- Fonts: Aref Ruqaa and Cairo, SIL Open Font License (see `assets/fonts/`).
- 3D: three.js, MIT. The house is drawn in code.
