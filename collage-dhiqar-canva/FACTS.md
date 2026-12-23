# Canva version of the Dhi Qar reel: "One day, three events" (21 December 2026)

Same story and same wording as the second reel. **The sources for every line, and what was left out on purpose, are in `../collage-dhiqar-2/FACTS.md`.** As there, neither the portrait nor the name "Abu Saleh al-Halfi" is used.

The words are Canva text and stay editable. The moving pictures under them are 40 clips, one per page, made here.
In the owner's Canva account: design `DAHejq4Cvc4`, 40 pages, 1080x1920, 55.8 s.

## Pictures and type

| What | Origin | Licence |
|---|---|---|
| Tank, camp | Archive pictures, U.S. Army 2011 and Enno Lenze 2014, labelled as archive on screen | Public domain; CC BY 2.0 |
| Burning car | Clip supplied by the owner, published by GEOPWATCH, credited on screen | All rights stay with its owner |
| Al-Zaidi's visit | Photo supplied by the owner; the publisher is not confirmed | All rights stay with its owner |
| Statement | Page supplied by the owner, words unaltered | |
| Maps | Natural Earth, world-atlas | Public domain |
| Type | Cairo. Canva draws the words with its own copy (2.010); the calendar uses `fonts/cairo` | OFL |

Photos and footage are shown in the ten shades of `palette.json`, not in their own colours. Nothing was generated.

## How it was made

```
npm install
python3 prep.py                                    # recolours the photos into assets/img
node build.mjs                                     # index.html, sfx.json, duration
hyperframes render . -q high --crf 16 -f 30 -w 4 -o renders/canva-raw.mp4
python3 ../collage-dhiqar-2/sound.py renders/sound.wav
python3 cut.py renders/canva-raw.mp4 renders/sound.wav renders/clips     # one clip per page, uploaded to Canva
node canva.mjs pages                               # code for Canva's editor: the empty pages
node canva.mjs fill ids.json                       # code for Canva's editor: clips, words, strike lines
# export from Canva as MP4, vertical 1080p, then:
python3 seal.py exported.mp4 renders/dhiqar-canva.mp4
```

## What to know about Canva

- A page with a clip lasts exactly as long as the clip, and the clip's sound is kept.
- **Hairlines.** Joined letters in Canva's Cairo touch without overlapping, so an export shows thin upright lines inside words. `type.mjs` picks sizes and letter spacing that keep them faint, and `seal.py` closes the rest in the exported file (from up to 82 levels of brightness down to 10 at most, over all 1674 frames). A film downloaded straight from Canva still has the faint ones, and a changed word can bring stronger ones back.
- One text box has one size and one letter spacing. Setting either for a part of the words changes all of them.
- The connector sets no page length, animation or sound, and does not offer Aref Ruqaa. Asked for 4K, it exports 1080p.
- A line that starts with a digit is laid out left to right, so Arabic lines start with a letter.
