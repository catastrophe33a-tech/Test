# Facts used on screen (checked 2026-12-22; the story is still developing)

- 21 Dec 2026, drone strike on a car, Batha, Dhi Qar, Baghdad-Basra highway; Kataib Hezbollah commander and 3 Iranians killed: https://english.aawsat.com/arab-world/5355360-drone-strike-iraq-kills-kataib-hezbollah-commander-3-iranians
  A local council source gave 3 dead; Kataib Hezbollah mourned 4 of its own members.
- Rear window: head of Dhi Qar council security committee, https://a5r5br.net/article/8712296 ; low flight: a truck driver quoted by Iraqi media.
- US official to Axios, US military carried it out: https://elsiyasa.com/article/440482
- Kataib Hezbollah accuses Israel and the US: https://www.alwafd.news/6030888
- 18 Dec deadline, dissolution of brigades 45, 46, 47: https://alquds.com/ar/posts/528787-kataib-hezbollah-withdraws-jorf-sakhr
- Army entered Jurf al-Sakhar, al-Zaidi visited: https://www.skynewsarabia.com/middle-east/1912182
- Seized drones and missiles: Iraqi source to Sky News Arabia. No figure was confirmed.
- First displaced families returned 21 Dec: https://964media.com/748807/
- Saqlawiyah missing: https://www.alquds.co.uk/ (request to al-Zaidi to investigate)
- Statement by Abu Mujahid al-Assaf, 21 Dec 2026, and the portrait: supplied by the user. The statement does not mention the strike itself.

Illustrations: car, drone, clock and road line are drawn; the road line and pins are approximate.
Archive media is labelled on screen and does not show the events themselves.

## Media credits (Wikimedia Commons)

| File here | Original | Author | Licence |
|---|---|---|---|
| eyeclip.jpg | Eye dilate.gif | Greyson Orlando | Public domain |
| tank1.jpg | M1 Abrams training in Iraq (original).jpg, Jan 2011 | Chad Menegay, U.S. Army | Public domain |
| tank2.jpg | M1 Abrams tanks in Iraqi service, Jan. 2011.jpg | Daneille Hendrix, U.S. Army | Public domain |
| camp.jpg | UNHCR Camp (15947735935).jpg, northern Iraq 2014 | Enno Lenze | CC BY 2.0 |
| boxes.jpg | Boxes of documents on repository shelving at The National Archives.jpg | The National Archives (UK) | CC BY 3.0 |
| mq9.jpg | MQ-9 Reaper aerial video DOD 107212162-5e1342c0d88af.webm, Nevada 2019 | Senior Airman Haley Stevens, U.S. Air Force | Public domain |
| type.jpg | Typewriter Optima M12 - typing.webm | Sounds of Changes | CC BY 3.0 |

fire.jpg: footage of the burning vehicle, from a clip published by Ajial (ajial.net) and supplied by the user. All rights stay with its owner; credited on screen.
fire-geopwatch.jpg: the same fire from the copy carrying the moving @GEOPWATCH mark, supplied by the user; used only when fire.jpg is absent. The mark is kept out of the frame by cropping, not erased, and the source is credited on screen. All rights stay with its owner.
Made from two parts of the 352x640 clip, every other frame: frames 24-92 cropped 352:336:0:4 and frames 240-264 cropped 352:336:0:140, tiled 8x6.
Al Jazeera also published a vehicle fire at Batha on the Baghdad-Basra road, and its first report counted 2 Iranians among the 4 dead.
visit.jpg: al-Zaidi's visit to Jurf al-Sakhar, Friday 18 Dec 2026, supplied by the user. Place and date match the photo of the same moment that Reuters credits to the prime minister's media office: https://www.reuters.com/ar/world/W3MDRBDFWBPBHA3AKXSNJCZJNY-2026-12-18/ . The publisher of this exact frame was not given. Optional: the card appears only when the file exists.
Prepared from the 450x254 original with `ffmpeg -i PHOTO -vf "scale=1350:-2:flags=lanczos,gblur=sigma=0.7,unsharp=7:7:0.9,hue=s=0,eq=contrast=1.12,noise=alls=7:allf=u" -q:v 2 assets/img/visit.jpg` (plain enlargement, no AI).
Cover (`node cover.mjs`): the portrait halfi.png, a drawn drone (not a specific model) and one frame of the GEOPWATCH clip. The user chose no credit line on the cover; the reel itself credits the clip on screen. cover-fire.png is source frame 44, cropped above the mark:
`ffmpeg -i CLIP -vf "select='eq(n,44)',crop=352:400:0:0,deblock=filter=strong:block=8:alpha=0.12:beta=0.07,scale=1408:1600:flags=lanczos,gblur=sigma=1.6,unsharp=9:9:0.8" -frames:v 1 assets/img/cover-fire.png`
mq9.jpg and type.jpg are optional: build.mjs adds those shots only when the files exist.
All converted to black and white and cropped. Map: Natural Earth, public domain.

Fonts: Lalezar, Cairo and Playfair Display are open licensed (OFL). sa-ohoud (three titles) was supplied by the user; its file carries no licence text.
