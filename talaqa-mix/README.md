# TALAQA, the mixed logo

The opening for the account's introduction, 8.6 seconds, vertical, flat black on white. Only the bullet is solid: spinning copper with light and shadow. The six letters of the mixed logo are drawn in one by one, each by its own design. A bullet enters at the T and cuts a torn way through the drawing of every letter, then the cut closes and the same logo stands.

All of it is Python: no generated pictures or video, no paid service.

```sh
pip install -r requirements.txt      # also needs ffmpeg
python film.py --still 1 4 7         # single pictures
python film.py --preview             # 540x960, 30 fps
python film.py                       # 1080x1920, 60 fps
# add --metal steel for a silver bullet
```

**Private draft.** Five of the six letters come from `fonts/restricted/`, which has no licence. The code reads them from there and copies nothing. Do not publish a video made with it, or add one to this public repository, before the owner has cleared the rights.

- `logo.py`: which letter comes from which font, and the spacing
- `bullet.py`: the metal bullet, ray traced
- `film.py`: `COME`, `SHOT`, `CLOSE` and `CAM` hold the timing, `LINE` and `HALF` the height and width of the cut
