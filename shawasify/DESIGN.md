# shawasify design system

The look of shawasify, taken from its live site and then improved. It replaces the visual part of `shawasify-design-brief.md`.

**Where each value comes from**

- **Live**: extracted from the live site by Firecrawl
- **Code**: read from the source of that same version (commit `bfb60ef`)
- **New**: chosen for this version, now in `styles.css`
- **Estimate**: judged by eye from a picture

## Source

| | |
|---|---|
| Page | https://shawasify.netlify.app/ (one page, no others exist) |
| Captured | 2026-12-22, fresh, with Firecrawl: branding, text and screenshot |
| Laptop | 1440 x 900, full page, scrape `01a29fb5-8438-73f9-acd0-6716a9544ddd` |
| Phone | 360 x 800, scrape `01a29fb5-843c-733c-a973-061395ccdd3e` |

Both screenshots were looked at closely. They aren't stored here, because they show song covers that belong to other people. The pictures below show the same version and the new one, run locally with sample songs and Netlify's own badge script.

![Laptop, before and after](design/laptop-before-after.jpg)
![Phone, before and after](design/phone-before-after.jpg)

## What the captures showed, and what changed

| Seen on the live site | Now |
|---|---|
| Netlify's badge covered Visualizer, Mute and Volume on a laptop, and Playlists and Add music on a phone | That corner stays empty (checked at 19 screen sizes) |
| Long Arabic titles lost their beginning | They are cut at the end, and keep their first words |
| File names showed underscores and hidden marks | Names are cleaned when the site is built |
| "Unknown artist", "Unknown album" and "Added: Today" filled the list | Left out when there is nothing true to say |
| A song that was still loading looked broken | A ring turns round Play, the line under the title says "Loading…", and the seek bar shows what has arrived |
| Visitors saw the owner's screen ("Library", "Drop MP3 files here") | "Shared with you", and a note that added songs stay private |
| The player bar was blank before the first song | It shows the first song and "Press play to start" |
| A link sent in a chat had no picture | `share.jpg` |
| System fonts, with Arabic drawn differently on every device | Cairo and Aref Ruqaa, for Arabic and English alike |

## Tokens

### Colour

Contrast is calculated against `--base`.

| Token | Value | Use | Contrast | Source |
|---|---|---|---|---|
| `--base` | `#120D16` | Page | | Live |
| `--surface` | `#1C1522` | Sidebar, player bar, panels | | Code |
| `--raised` | `#2A2032` | Buttons, search, menus, hovered rows | | Live |
| `--line` | `#3B2F45` | Borders | | Code |
| `--text` | `#F7F2EA` | Main text | 17.2 | Live |
| `--muted` | `#B3A6BC` | Secondary text | 8.3 | Live |
| `--saffron` | `#FFB52E` | Play, the current song, anything switched on | 10.9 | Live |
| `--on-saffron` | `#1A1204` | Text on saffron (10.5 there) | | Live |
| `--saffron-hover` | `#FFC75F` | Saffron under the pointer | | Code |
| `--coral` | `#FF6B6B` | Likes and errors | 6.9 | Code |
| `--plum`, `--night` | `#84205A`, `#2A1239` | Header light, left to right | | New |
| `--track`, `--loaded` | `#75657F`, `#A999B6` | Seek bar: not loaded, loaded | 3.6, 7.2 | New |
| `--tint` | from the current cover | Header light and the current row, fades over 0.8s | | Code |

Saffron marks the main action, the song that is playing, and anything switched on. Nothing else.

### Type

| Role | Font | Size / line | Source |
|---|---|---|---|
| Page title | Aref Ruqaa 700 | 38 to 84px by width / 1.3, phones 28 to 48px | New (was 56px system font, Live) |
| Lyrics | Aref Ruqaa 700 | 28 / 44 | New |
| Song title in the full player | Aref Ruqaa 700 | 24 / 1.6, up to two lines | New |
| Cover letter | Aref Ruqaa 700 | 46% of the cover | New |
| Song titles, buttons | Cairo 700 | 15 / 24 | New |
| Body | Cairo 400 | 14 / 22 | 14px is Live, the rest New |
| Small text | Cairo 500 | 13 / 16, never smaller | New (some was 12px, Live) |

Never add letter spacing to Arabic: it breaks the joins. Song names stay on the left edge even in Arabic, so the list keeps one line. Lyrics follow the direction of their own text.

### Space, corners, shadow, motion

- **Space**: steps of 4px (Live). Page edge 32px, phones 20px (Code).
- **Corners**: 8px for rows and small covers (Live). 12px for cards and dialogs, 16px for phone sheets, full round for buttons and search (Code). 12px for the header covers (New).
- **Shadow**: `0 6px 24px rgb(255 181 46 / .28)` under a hovered main button, `0 12px 32px rgb(0 0 0 / .5)` for menus and video (Live). `0 16px 40px rgb(0 0 0 / .45)` for header covers (New).
- **Motion**: 0.15s for colour, 0.2s for press and grow (Code). 0.5s as the header covers arrive (New). With reduced motion on, nothing moves.
- **Touch**: every button is at least 44px.

## Layout

| Width | Frame |
|---|---|
| 900px and up | Sidebar 248px, song list, lyrics panel 360px when open, player bar 88px |
| 768 to 899px | Sidebar 72px, icons only |
| 768 to 1180px with the badge | Player bar 120px, with Lyrics, Visualizer and Mute above the badge |
| Up to 767px | Song list, mini player 64px, three tabs 60px |
| Up to 520px tall | Smaller header, so songs show without scrolling |

The list also answers to its own width: under 900px it drops Added, under 620px it drops Album and the header equalizer.

Order in the main area: covers, label, title and count, then Play, Shuffle, Share and search, then the songs.

**The badge corner.** Netlify's badge is 168 x 38px, 18px from the right and bottom (measured from its script). When it is on the page, `--badge` becomes 198px and the layout moves aside. Don't hide the badge or cover it.

## Components

- **Main button**: saffron pill, 56px tall in the header and 44px elsewhere. Grows 3% under the pointer, shrinks 5% when pressed.
- **Icon button**: 44px round, muted. Turns saffron with a small dot when on.
- **Cover**: the song's own picture. Without one, two colours and a circle picked from the title, with its first letter centred by measuring the ink.
- **Header covers**: up to three, fanned out. The one that is playing is in front.
- **Header equalizer**: bars that follow the sound, about 70 Hz to 6 kHz. At rest it takes a shape made from the title. YouTube's sound can't be read, so those songs get a slow wave.
- **Song row**: 64px tall with a 48px cover. States: hover, playing (tinted, saffron title, moving bars), paused, loading.
- **Player bar**: song, controls, extras. On phones a mini player that opens to full screen by a tap or a swipe up.
- **YouTube video**: at least 200px tall, never covered, as YouTube requires. The playing row scrolls up if the video would hide it.
- **Menus**: a small panel on laptops, a sheet from the bottom on phones.
- **Messages**: light, or coral for errors. Say what happened and what to do next.
- **Empty states**: one line on what is missing and one button that fixes it.

## Pictures and fonts

| File | What it is |
|---|---|
| `cairo.woff2` (52 KB) | Cairo, weights 400 to 800, supplied by the site's owner |
| `aref-ruqaa.woff2` (60 KB) | Aref Ruqaa Bold, supplied by the site's owner |
| `fonts-licence.txt` | Both fonts are under the SIL Open Font License. Keep this file beside them |
| `share.jpg` (1200 x 630) | The picture shown when the link is sent in a chat. The name sits in the middle so a square crop keeps it |

Icons are inline SVG on a 24px grid with 1.75px lines. The live page has no picture files of its own apart from the covers inside songs.

The supplied Qatar2022 Arabic font isn't used. It says "Exclusively designed for FIFA. All rights reserved." and came with no licence.

## Rules for building

1. Plain HTML, CSS and JavaScript. No frameworks, no server, and nothing loaded from other sites except YouTube's player.
2. The app must also open straight from a folder, without a web address.
3. Keep `const AUDIO_EXT` and `function readDuration` in `app.js`: `build-songs.js` reads the code between them.
4. New colours and sizes go into the tokens at the top of `styles.css`.
5. Check every change with Arabic and English names, at 320px, 360px, 820px and 1440px, with the badge on the page.

## Open points

- Checked in Chromium only. Safari, Firefox and real phones are untested.
- Hover, motion and small-screen rules come from the code, because a still picture can't show them.
- The top-left header colour before this version looked muddy (Estimate). The new one is a matter of taste too.
- Cairo has no Kurdish ڕ ێ ۆ ە ڵ, and Aref Ruqaa has no Turkish ş ğ İ. Those letters use the next font in line.
- The share picture's address in `index.html` is fixed to `shawasify.netlify.app`. Change it if the site moves.
- Netlify may change the size of its badge.
