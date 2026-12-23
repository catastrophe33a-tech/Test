# Second Dhi Qar reel: "One day, three events" (21 December 2026)

Facts checked 2026-12-22 and 2026-12-23. The story is still developing.

## What is said on screen, and where it comes from

| On screen | Source |
|---|---|
| Drone strike on a car near Batha, Dhi Qar, on the Baghdad-Basra road, Monday 21 Dec; 4 dead | https://www.omandaily.om/article/1217538 , https://english.aawsat.com/arab-world/5355360-drone-strike-iraq-kills-kataib-hezbollah-commander-3-iranians |
| Abu al-Mojtaba, a Kataib Hezbollah commander | Oman Daily (above) and Reuters (below) |
| 3 Iranians from the Quds Force, "according to Reuters"; the Pentagon declined to comment | https://www.reuters.com/world/middle-east/iran-condemns-us-attack-iraq-that-killed-three-iranians-2026-12-22/ |
| "There is another account": the Security Media Cell says all four dead were Iranian | Reuters (above) |
| "The strike was American", a US official to NBC | https://www.nbcnews.com/world/middle-east/us-strikes-vehicle-iraq-killing-multiple-iranians-us-official-says-rcna615886 |
| Statement of Abu Mujahid al-Assaf, dated 21-12-2026, point four | Both pages supplied by the user. The words of page 2 are shown unaltered down to the end of its text; only its colours follow the reel. No order in time between the statement and the strike is claimed |
| First displaced families back in Jurf al-Sakhar, away since 2014 | https://964media.com/748807/ , https://www.longwarjournal.org/archives/2026/12/iraq-condemns-reported-us-drone-strike-as-baghdad-increases-pressure-on-kataib-hezbollah.php |
| 15 Dec: order to dissolve brigades 45, 46 and 47 | https://asharq.com/politics/206523/ , https://alquds.com/ar/posts/528787-kataib-hezbollah-withdraws-jorf-sakhr |
| 18 Dec: Iraqi forces took over Jurf al-Sakhar | https://www.skynewsarabia.com/middle-east/1912182 . They had begun to enter on 20 Nov (https://www.skynewsarabia.com/middle-east/1906021), so the reel says "took over", not "entered" |
| 18 Dec: first prime minister to go there in 12 years | Long War Journal (above) |
| 22 Dec: "It will not pass without a response", Mohammad Mokhber, adviser to Khamenei | Oman Daily (above) |
| 22 Dec: al-Zaidi's government "will not allow Iraq's sovereignty to be violated" and ordered an investigation | Oman Daily (above) |

The end asks "coincidence, or a message?" and leaves the answer to the viewer.

**Left out on purpose:** the portrait and the name "Abu Saleh al-Halfi" that the first reel and its cover show as killed. He is not among the four names Kataib Hezbollah published, and Al Arabiya reported that he denied in person being in the car: https://www.instagram.com/reel/DhN_B0mBg-7/ .

## Pictures

| File here | Original | Author | Licence |
|---|---|---|---|
| ps-tank.png, ps-tanks*.jpg | M1 Abrams training in Iraq (original).jpg and M1 Abrams tanks in Iraqi service, Jan. 2011.jpg (Wikimedia Commons) | Chad Menegay and Daneille Hendrix, U.S. Army | Public domain |
| ps-camp*.jpg | UNHCR Camp (15947735935).jpg, northern Iraq 2014 (Wikimedia Commons) | Enno Lenze | CC BY 2.0 |
| fire-colour.jpg, ps-fire*.jpg | Clip of the burning car supplied by the user, published by GEOPWATCH. Credited on screen; the moving mark is kept out by cropping, not erased | All rights stay with the owner | |
| ps-visit.png | Al-Zaidi's visit to Jurf al-Sakhar, supplied by the user; the publisher is not confirmed | All rights stay with the owner | |
| st1.jpg, st2.jpg | The statement, supplied by the user | | |
| map1, map2, shapes | Natural Earth (borders, rivers) and world-atlas | | Public domain |

Tank and camp are archive pictures and say so on screen. Fonts: Anton and Cairo (OFL); sa-ohoud supplied by the user, without a licence text.

## Colours

The ten shades of `palette.json` come from a palette card supplied by the user (marked "Designed by cindyroamingdesigns.com"). They are the shades as seen in that picture. The codes printed on the card are paler, so they are not used.
Each event has its own shade: the strike blushed earth and rose, the statement honey gold, the return sage and olive. The footage, the statement page and the photos are shown in these shades, not in their own colours.

## How it was made

Adobe, through its connector: Photoshop cut out the tank and the group in the visit photo and printed the footage, maps, shapes, gradients and photos as ink dots (colour halftone), and made the torn versions (glitch); Lightroom made the black-and-white versions. No generated pictures, no stock purchases.
Here: colouring of those pictures, all text, motion, sound and the final file. The connector's own video export could not be used from this machine.

```
npm install
node plates.mjs src/plates && python3 grads.py     # flat maps, shapes and gradients, sent to Photoshop
python3 prep.py                         # colours the Photoshop pictures: assets/img/d-*
node build.mjs                          # index.html, sfx.json, duration
hyperframes render . -q high --crf 16 -f 30 -w 4 -o renders/raw.mp4
python3 sound.py renders/sound.wav
ffmpeg -i renders/raw.mp4 -i renders/sound.wav -map 0:v -map 1:a \
  -vf "scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p" \
  -c:v libx264 -preset fast -crf 22 -maxrate 8500k -bufsize 17M -g 60 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -movflags +faststart renders/reel.mp4
```

The colour step matters: the renderer writes BT.601 values but labels them BT.709, which shifts every shade. It was measured on a plain red frame (#D9352B came out orange). Without the accurate_rnd flags the black gets a green tint.
