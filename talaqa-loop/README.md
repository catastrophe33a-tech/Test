# TALAQA loop

A 9 second vertical loop for the TALAQA account. The word is built from small bullets and splinters. The camera goes through the bullet hole in the Q, down a rifled barrel, out into flying splinters, and they build the same word again. The last picture runs into the first one.

Everything is computed in Python. No font, picture, model or paid service is used; the letters are drawn in `word.py`.

```sh
pip install -r requirements.txt      # also needs ffmpeg
python render.py --still 0 3.75 7    # single pictures
python render.py --preview           # 540x960, 30 fps
python render.py                     # 1080x1920, 60 fps
```

Results go to `out/`, which git ignores. There is no sound yet.

- `word.py`: letters, hole, cracks, and where each piece starts, rests and goes
- `render.py`: camera, light, drawing and export. `T` is the length, `PASS` the second in the hole

The loop is exact because the world repeats: another word stands `STEP` further on, one loop younger. Keep every movement a function of a word's own time and it stays exact.
