# Third Dhi Qar reel: "One day, three events" (21 December 2026), paper, dark room, one red

Same story and same facts as the second reel. **The sources for every line, and what was left out on purpose, are in `../collage-dhiqar-2/FACTS.md`.** As there, neither the portrait nor the name "Abu Saleh al-Halfi" is used, and no order in time between the statement and the strike is claimed. Searched again on 2026-12-24: nothing newer that changes a line.

The words in quotation marks are quotations: the statement of Abu Mujahid al-Assaf (point four, word for word; "with Ali al-Zaidi" stands outside the marks because the page says "the sayyid Ali al-Zaidi"), Mohammad Mokhber, and al-Zaidi's government.

## The look

The owner sent a video and asked for the same style, inspired by it and not copied (its right-hand half). Taken from it: paper, a near-black room and a full red that take turns; one red thing in each picture; a light and a heavy weight of one typeface side by side; words that arrive one by one from blurred to sharp; a picture that acts out the word; quick pans with motion blur. Everything in the pictures is this reel's own: a red thread that runs through the whole story and becomes knots, a question mark, a rope that breaks, twelve years, the border of Iraq and a speech bubble.

Only three colours carry it: paper `#EAE3DB`, black, and one red `#C8161D`. Cairo throughout, from 300 to 1000, because the style lives on that contrast.

## Pictures

| What | Origin | Licence |
|---|---|---|
| Calendar, car, seats, lectern, microphones, door and suitcase, dice, envelope | Modelled and rendered here with Blender (`blender/`) | Own work |
| Thread, knots, dust, drone shadow | Drawn by `motion.js` | Own work |
| Burning car | Clip supplied by the owner, published by GEOPWATCH, credited on screen; shown at about half speed, in black, red and white | All rights stay with its owner |
| Tank | "M1 Abrams training in Iraq", U.S. Army, 2011 (Wikimedia Commons), labelled as archive on screen | Public domain |
| Camp | "UNHCR Camp (15947735935)", Enno Lenze, northern Iraq, 2014 (Wikimedia Commons), labelled as archive on screen | CC BY 2.0 |
| Al-Zaidi's visit | Photo supplied by the owner; the publisher is not confirmed | All rights stay with its owner |
| Border of Iraq | Natural Earth | Public domain |
| Type | Cairo, `fonts/cairo` | OFL |

Photos and footage are cropped, enlarged and shown in black and white or in the reel's colours. Nothing in them was added or moved, nothing was generated and nothing was bought. The tank and the visit never share a frame.

## How it was made

```
npm install
node textures.mjs                       # the calendar's pages and the mark on the seal, for Blender
PY=python-with-bpy sh blender/all.sh    # every prop at full size, about forty minutes on four cores
python3 prep.py                         # photos, footage and grounds: assets/img
node build.mjs                          # index.html, sfx.json, sound.json, duration; lists the pictures it finds, so only after Blender
hyperframes render . -q high --crf 16 -f 30 -w 4 -o renders/raw.mp4
python3 sound.py renders/sound.wav      # uses the generators of ../collage-dhiqar-2/sound.py; no music
ffmpeg -i renders/raw.mp4 -i renders/sound.wav -map 0:v -map 1:a \
  -vf "scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p" \
  -c:v libx264 -preset fast -crf 22 -maxrate 6500k -bufsize 13M -g 60 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart renders/dhiqar-reel3.mp4
```

Words, layout and scene times are in `build.mjs`, everything that moves is in `motion.js`. One beat is 0.6 s. The colour step is needed because the renderer writes BT.601 values and labels them BT.709.
