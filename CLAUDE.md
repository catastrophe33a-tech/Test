# Instructions for this repository

The owner makes Arabic news reels here, and also keeps websites, posters and small apps. Each folder at the root is a project of its own, with its own `package.json` and notes.

| Folder | What it is |
|---|---|
| `collage-remotion/` | Paper-collage reels in Remotion. `npm run prep` (photos), `npm run studio` (preview), `npm run reel` (final MP4) |
| `collage-dhiqar/` | Finished reel in HTML and GSAP, rendered with HyperFrames. `node build.mjs`; sources in `FACTS.md` |
| `shawasify/` | The public website that Netlify serves |
| `server.js`, `public/` | Document archive prototype. `npm start`, port 3000 |
| `smoke-bust/` | 3D portrait page |
| `blood-trial/` | Small trial of the Blood language (pre-alpha). Install and run steps in its `README.md` |
| `fonts/` | The owner's fonts |

Newer reels may sit on branches that are not merged yet. Look with `git branch -r` before saying that something does not exist.

## Working with the owner

- Reply in simple Arabic, in Iraqi dialect when the owner writes it. Keep it short, with the next step first and English button names as they appear on screen.
- Start a news reel with the `news-reel` skill. Start any other new idea with `idea`. Use `brainstorming` for apps and features, not for videos, images or pages.
- Before designing a cover, poster, collage, logo or social post, read the `design-lessons` skill.
- When a video needs a transition or a sound effect, look in the `reel-kit` skill before making or searching for one.
- Use free tools. Before a step that spends credits, say its exact cost and wait for a yes to that step. A yes to the idea or the model is not a yes to spend.
- Work on a branch. The owner reviews the pull request and merges it.
- Put a new reel in a new folder. Change finished projects only when asked.
- This repository is public. Keep the owner's recordings, supplied photos, renders and keys out of git, with a `.gitignore` in each project.
- Before saying that a video is done, run the `check-video` skill on the final MP4 and look at its contact sheet.

When the owner corrects the same thing twice, offer to add it here as one line.

## Fonts

For any new page, design, image, video or document, use the fonts in `fonts/` instead of system fonts, unless the owner asks for something different.

| Use | Font | Files |
|---|---|---|
| Body text, buttons, forms, numbers (Arabic and English) | Cairo, 200 to 1000 | `fonts/cairo/` |
| Large Arabic titles | Aref Ruqaa, 400 and 700 | `fonts/aref-ruqaa/` |
| Short decorative English, such as a name or signature | Great Vibes, 400 | `fonts/great-vibes/` |
| Heavy modern Arabic titles, restricted (see below) | Qatar2022 Arabic, 100 to 900 | `fonts/restricted/qatar2022-arabic/` |
| Arabic poster titles, restricted (see below) | EYEN Ammon, Bold only | `fonts/restricted/eyen-ammon/` |
| Decorative Latin titles, restricted (see below) | The "Traced" fonts, one weight each | `fonts/restricted/traced-*/` |

A font the owner names for a piece of work wins. Read `fonts/README.md` before using any of them: it says which letters each font lacks, how to load them on the web and in video, and how the traced fonts work.

**Restricted fonts** came without a licence. Use them for private drafts. Before one goes into anything public or commercial, tell the owner about the rights and get their yes. Otherwise use Cairo or Aref Ruqaa.
