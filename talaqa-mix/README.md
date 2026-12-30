# TALAQA, the mixed logo

The opening for the account's introduction, 9 seconds, vertical. The six letters of the mixed logo come in one by one, each in its own way. A bullet enters at the T and breaks them into large solid parts, and the parts fit together into the same logo.

All of it is Python: no generated pictures or video, no paid service.

```sh
pip install -r requirements.txt      # also needs ffmpeg
python film.py --still 1 4 7         # single pictures
python film.py --preview             # 540x960, 30 fps
python film.py                       # 1080x1920, 60 fps
```

**Private draft.** Five of the six letters come from `fonts/restricted/`, which has no licence. The code reads them from there and copies nothing. Do not publish a video made with it, or add one to this public repository, before the owner has cleared the rights.

- `logo.py`: which letter comes from which font, and the spacing
- `film.py`: `COME`, `SHOT`, `BACK` and `CAM` hold the timing
