# shawasify: design brief

**Tagline:** Your music. Your files. Front row.
**Product:** A browser music player for the listener's own audio files, with the polish of a premium streaming app and a look of its own: warm saffron on deep plum-black. Always write the name in lowercase.
**Audience:** People aged 18–45 who own their music (downloads, CD rips, Bandcamp purchases, their own recordings) and listen on a laptop or desktop. They want a beautiful player with no account, ads or uploads.

## Rules

- Plain HTML, CSS and JavaScript. No server, frameworks, build step or network requests. It must run by double-clicking `index.html`, so use classic scripts, not ES modules.
- No external images or fonts. Every icon is inline SVG. Cover art comes from the song file's own tags; if there is none, draw a two-colour CSS gradient chosen from the album name.
- Add music by file picker, folder picker or drag and drop. Save songs and playlists in IndexedDB; if storage is unavailable, keep them for the session.
- Do not copy Spotify's green, logo, icons or wording.

## Layout

Sidebar 248px on the left, scrolling main area, now-playing bar 88px fixed across the bottom. Lyrics open as a 360px right-hand panel; the visualizer covers everything above the bar. Below 900px the sidebar shrinks to 72px, icons only. Below 600px it becomes a bottom tab bar, the table shows only title and duration, and lyrics go full screen.

## Screen sections and exact copy

`{braces}` mark live values. Icon-only buttons use the quoted text as both `aria-label` and tooltip.

| # | Section | Contents | Copy |
|---|---|---|---|
| 1 | **Sidebar** | Wordmark, navigation, playlist list, add button pinned at the bottom | "shawasify" · "All songs" · "Liked songs" · heading "Playlists" · "New playlist" · "Add music" |
| 2 | **Playlist header** | 200px cover, label, title, totals and actions, over a gradient taken from the cover | "Playlist" · "{name}" · "{n} songs, {h} hr {m} min" · "Play" / "Pause" · "Shuffle" · "More options" · menu: "Rename", "Delete playlist" |
| 3 | **Track table** | Search field, sticky column headings, 56px rows. Hover swaps the number for a play icon; the current row has a saffron title and moving bars | Search: "Search your songs" · "#", "Title", "Album", "Added", "Time" · row menu: "Play next", "Add to playlist", "Like" / "Unlike", "Remove from library" |
| 4 | **Now-playing bar** | Left: cover, title, artist, like. Centre: controls above the seek bar. Right: lyrics, visualizer, volume | "Shuffle", "Previous", "Play" / "Pause", "Next", "Repeat: off" / "Repeat: all" / "Repeat: one", "Lyrics", "Visualizer", "Mute" / "Unmute" · idle: "Nothing playing" |
| 5 | **Visualizer view** | Full-size canvas driven by the Web Audio analyser, with title and artist at lower left. Controls fade after 3 seconds without movement | "Bars", "Wave", "Pulse" · "Full screen" / "Exit full screen" · "Close visualizer" |
| 6 | **Lyrics panel** | Reads an `.lrc` or `.txt` file, or lyrics in the song's tags. Timed lines scroll, highlight and seek on click; plain text just scrolls | Heading "Lyrics" · "Add lyrics file" · "Close lyrics" |
| 7 | **Empty state** | First-run view replacing sections 2 and 3: line-drawn record, heading, text, two buttons. The whole window accepts drops | Below |

**Empty states and messages**

| When | Heading | Text | Button |
|---|---|---|---|
| No music yet | "Bring your music in" | "Drop songs or a folder here. Everything stays on this device." | "Choose files" · "Choose folder" |
| Dragging files | "Drop to add" | None | None |
| Empty playlist | "This playlist is empty" | "Add songs from your library to get it started." | "Browse all songs" |
| No liked songs | "No liked songs yet" | "Tap the heart on any song to keep it here." | "Browse all songs" |
| No search results | "No songs match “{query}”" | "Check the spelling or try another word." | "Clear search" |
| No lyrics | "No lyrics for this song" | "Add an .lrc or .txt file to see the words here." | "Add lyrics file" |
| Visualizer, idle | "Play something to see it move" | None | None |
| Delete playlist | "Delete “{name}”?" | "The songs stay in your library." | "Delete" · "Cancel" |
| Toasts | None | "{n} songs added" · "Can't play {file}. This browser doesn't support the format." · "Storage is full. New songs will only last until you close this tab." | None |

## Colour

| Role | Hex | Use |
|---|---|---|
| Base | `#120D16` | App background |
| Surface | `#1C1522` | Sidebar, now-playing bar, panels |
| Raised | `#2A2032` | Row hover, menus, inputs |
| Line | `#3B2F45` | Decorative dividers only |
| Text | `#F7F2EA` | Titles, main text |
| Muted text | `#B3A6BC` | Artists, column headings, inactive icons |
| Saffron | `#FFB52E` | Main button, current song, progress, focus ring |
| Saffron hover | `#FFC75F` | Main button hover |
| Coral | `#FF6B6B` | Likes, errors, visualizer gradient end |
| On saffron | `#1A1204` | Text and icons on saffron |

Keep saffron for the main action and what is playing. Dark theme only.

## Type

`font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;`

| Style | Size / line height | Weight |
|---|---|---|
| Playlist title | 56 / 60px (32 / 36px under 900px) | 800 |
| Empty-state heading | 28 / 34px | 700 |
| Lyrics line | 24 / 34px | 700 |
| Wordmark, panel heading | 20 / 26px | 700 |
| Song title, button | 15 / 20px | 600 |
| Body, artist, navigation | 14 / 20px | 400 |
| Column heading, time | 12 / 16px | 500 |

Use `font-variant-numeric: tabular-nums` for all times. Cut long titles with an ellipsis.

## Icons, shape and motion

- **Icons:** inline SVG, 24×24 viewBox, 1.75px stroke, round caps and joins, `currentColor`, no fill. Only play, pause, previous, next and an active heart are filled. Show at 20px, or 24px for play.
- **Shape:** 8px corners on covers and rows, 12px on panels, fully round buttons. Play is a 40px circle in the bar and 56px in the header. Clickable areas are at least 44px, even where the visible shape is smaller.
- **Motion:** 150ms for hover, 250ms for panels, ease-out. With `prefers-reduced-motion`, turn off the moving bars and panel slides, and draw the visualizer as a slow, gentle wave.
- **Keyboard:** Space plays or pauses, ←/→ seek 5 seconds, ↑/↓ change volume, M mutes, L opens lyrics, V opens the visualizer, Esc closes. Ignore these while typing or when a control that uses the key has focus. Every control needs a visible 2px saffron focus ring.

## Done when

A new user can open the file, drop in a folder, and play, search, like, build a playlist, read lyrics and watch the visualizer, using mouse or keyboard, with zero network requests.
