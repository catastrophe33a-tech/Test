# TALAQA: the shot

A 14.5 second vertical introduction for the TALAQA account. Pencil lines sketch the word, the six letters land on them, a bullet enters at the T and leaves through the last A, and the 34,000 splinters build a logo, a street banner, a shop front, a price tag and then TALAQA again. Someone signs it طلقة by hand.

Everything is written in Python: no generated pictures or video, and no paid service. The letters and objects are drawn in `shapes.py`. The Arabic word uses Cairo and Aref Ruqaa, both free (licences in `fonts/`).

```sh
pip install -r requirements.txt      # also needs ffmpeg
python film.py --still 1.7 5.2 9     # single pictures
python film.py --preview             # 540x960, 30 fps
python film.py                       # 1080x1920, 60 fps
```

Results go to `out/`, which git ignores. There is no sound yet. Useful moments for it: the letters land at 0.22 to 1.22, the bullet hits at about 2.2, the shapes start to change at 3.7, 5.75, 7.75, 9.75 and 11.45, and the signature starts at 12.75.

- `shapes.py`: what the splinters turn into
- `film.py`: `SHOT`, `MORPH`, `SKETCH` and `CAM` hold the timing; the rest moves and draws the pieces
