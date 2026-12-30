---
name: news-reel
description: Make a vertical Arabic news reel, with its cover and caption, from a news story, links, a script or the owner's voice recording. Checks the facts, times the pictures to the voice, builds with free tools and prepares the file for Instagram. Use for a reel about news or politics, such as "ريل عن خبر", "سويلي ريلز إخباري", "هذا النص والصوت، سويه فيديو", or to update a news reel after the story changes. For an explainer that is not news use collage; for an advert use cinetic-studio.
---

# News reel

The owner usually writes the script (often in NotebookLM, from sources) and records the voice. Your part is the facts, the pictures, the timing, the build and the finished file.

Copy this list into your todos and work through it in order.

1. **Take stock.** Find what came with the request: script, voice, photos, a video to take the style from, length, account name. Use a supplied script word for word. If there is no script, write one from the checked facts and show it before building. Ask one question at most, and only if the answer changes the reel.
2. **Check the facts** and write `FACTS.md`, as described below.
3. **Plan the scenes.** One idea a scene: the words said, the words on screen, the picture, the seconds. Say in two or three lines what the owner will get, then go on. For the look of the scenes and the cover, read the `design-lessons` skill first.
4. **Collect the pictures.** The owner's first, then free ones from Wikimedia Commons with author and licence noted. List any that are missing, with what each should show.
5. **Build** in a new folder, as described below.
6. **Look at stills** of every scene before the full render. Fix cut words, overlaps, empty halves and wrong letters.
7. **Render, then run the `check-video` skill** on the final file.
8. **Hand over** the MP4, the cover, a caption and short upload steps. Read `instagram.md` in this folder for the export settings, the caption and the steps.

## Facts

- Each name, number, date and quotation on screen has a source link in `FACTS.md`, with the date you checked it. What you cannot confirm stays out, and `FACTS.md` says that it was left out and why.
- When sources disagree, show both versions and say who gave each.
- Take special care with who died, who did it and who said it. One source is not enough for a name.
- Report claims as claims: "حسب رويترز", "البيان يقول". Do not suggest an order or a cause that no source gives.
- Label archive pictures "أرشيف" on screen. Never let one pass for the event.
- When the script is settled, have the `fact-checker` agent read it with fresh eyes. Settle what it reports before you render.
- Before handing over, search once more for news since `FACTS.md` was written. If something changes a line, tell the owner first.

If the script says something the sources contradict, tell the owner and offer a new line. Do not change it silently.

## Build

| Situation | Start from |
|---|---|
| The owner names an earlier reel or its look | A copy of that reel's folder. It may be on another branch: find it with `git branch -r` and `git ls-tree` |
| Paper collage with maps, photo cards and keywords | `collage-remotion/`: the storyboard is `src/reel-data.mjs` |
| Vox-style or engraving collage | The `collage` skill |
| The owner sends a video "like this" | Take the ideas and the rhythm, not its pictures or layout |

- **Voice:** get the time of each word (step 3 of the engraving reel in the `collage` skill), correct the words against the script, and let pictures land on the words that name them. In `collage-remotion`, set each line's `d` in seconds from the recording and add the voice as a second `Audio`. No free voice here speaks Arabic, so ask for a recording if there is none, or make the reel with sound effects only.
- **Arabic on screen:** animate whole words, never single letters. Start a line with a letter, not a digit, or it may be laid out left to right.
- **Transitions and sounds:** take them from the `reel-kit` skill. Two or three kinds in a reel, one main sound for each cut, and the quiet ones for news with victims.
- **Fonts:** load the files from `fonts/` and make the render stop if one is missing. A silent fallback to a system font has to be fixed.
- **Safe area** at 1080x1920: keep words and faces inside x 60 to 1020 and y 230 to 1450.
- **Real people:** crop, recolour and cut out only. Never change a face or what someone is doing, and do not name anyone from their face.
- **Nothing paid** unless the owner says yes to that step and its price.
- **Long renders:** run them in the background, and tell the owner in a few words what is running.

Write the build commands into `FACTS.md`, so that the next session can render the reel again.
