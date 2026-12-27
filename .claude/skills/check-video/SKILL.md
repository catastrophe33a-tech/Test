---
name: check-video
description: Check a finished video before handing it over or calling it done. Measures size, length, frame rate, sound, black or frozen stretches and upload limits, and makes a contact sheet to look at. Use after every final render of a reel, advert, film or collage, and when the owner asks whether a video is ready, such as "افحص الفيديو", "الفيديو جاهز؟", "check the video".
allowed-tools: Bash(sh "${CLAUDE_SKILL_DIR}/scripts/check.sh" *)
---

# Check a video

A render that finished without an error can still be silent, frozen, cropped or in the wrong font. Look before saying it is done.

1. Run the script on the final file. Add the planned length in seconds if you know it.

   ```sh
   sh "${CLAUDE_SKILL_DIR}/scripts/check.sh" path/to/final.mp4 57
   ```

   It prints PASS, WARN or FAIL lines and writes two files beside the video: `final.check.txt` and `final.sheet.jpg`. It needs ffmpeg.

2. **Open `final.sheet.jpg` and look at every frame.** Check for:
   - Arabic letters that are joined and run right to left
   - the fonts that were chosen, not a system fallback
   - words that are cut, overlapping or outside the safe area
   - empty cards, missing pictures, placeholder text
   - scenes in the order of the script

   When a frame is too small to judge, take that moment out in full size: `ffmpeg -ss 12.5 -i final.mp4 -frames:v 1 still.png`.

3. For news, read each name, number and date on screen against `FACTS.md`.
4. Fix every FAIL and render again. Explain a WARN that you leave, such as a frozen stretch that is meant to hold.
5. Report the result with the numbers, and name what you could not check. You cannot hear the sound or judge the pronunciation, so ask the owner to listen once.

Do not loosen the script's limits to make a video pass.
