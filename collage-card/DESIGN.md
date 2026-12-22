# Design notes

Two sources, two layers:

- **Picture:** the paper-collage language of the repo's `collage-broll-explainers` skill. Flat strong colour field, black-and-white halftone cut-outs, coloured cardstock, cream keylines, soft paper shadows, everything assembled from an empty frame. No image or video model was used; the pieces are drawn in the browser from public-domain photos.
- **Interface:** buttons, note, sticker, pasted words and focus ring follow a real site's design system, extracted with Firecrawl.

## Reference

Oatly UK, <https://www.oatly.com/en-gb>, captured 2026-12-22: full-page desktop and mobile screenshots (both looked at), branding data, page HTML and the stylesheet `/_next/static/css/e4f0eca94e9c07f7.css`. No Oatly logo, picture, text or font is used here.

### Extracted from the CSS

| Role | Value | Used in the card |
|---|---|---|
| Page paper | `#FFFEF6` | note, word strips, name sign |
| Ink | `#000` | 1px borders, hard shadows, button text |
| Accents | `#98C5D3` `#F8C8D8` `#A67EB1` `#68C74E` `#E43E39` | cabins, sticker line |
| Radius | `0` everywhere | same |
| Card | 1px black border, shadow `2px 2px 0 #000` | note (3px) |
| Big button | second sheet behind it: `.125rem .25rem 0 #fff, .375rem .5rem 0 #000` | `.btn.big`, scaled down |
| Focus | `0 0 0 4px #98C5D3` | same, plus a 1px black line so it shows on every colour |
| Press | `transform .1s ease-out, box-shadow .1s ease-out` | same |

### Seen in the screenshots (estimates)

- Headline words are separate white strips with rough edges, slightly rotated and overlapping. Used for «كل / عام / وأنت / بخير».
- A seven-sided sticker with a white edge and a thin red line hangs over a card's corner. Used for the occasion on the note.
- Dot fields are a 45° halftone screen. Used on the sun, flower and moon.
- On mobile, panels span the width and buttons stay large. Used for the note and the start button.

### Changed on purpose

- Type: Rakkas for display and Noto Naskh Arabic for the message, both from Google Fonts. The site's own typefaces are licensed and have no Arabic.
- Layout is right to left. The arrow and the button turn the wheel clockwise; dragging works both ways.
- The colour field changes with the season, one sheet every three months.

### Not checked on the reference

Hover and pressed states were read from the CSS only. Its animations were not recorded.

## How the card behaves

| Click | What happens |
|---|---|
| 1–7 | the first in the queue (six animals, then a present) jumps into the cabin at the bottom |
| 3, 6, 9, 12 | a new sheet of sky is pulled across |
| 8–11 | one word of the greeting is pasted |
| 12 | the named cabin reaches the top, the wheel locks, the note comes in |

One click is 45° and one month, so twelve clicks are one and a half turns: the cabin that starts at the bottom ends at the top. Dragging, tapping, the button and the arrow keys all drive the same angle. With reduced motion the steps happen without movement.

## Changing the card

Everything personal is in `CARD` at the top of `card.js`: `to`, `from`, `occasion` (`ny`, `fitr`, `adha`, `bday`) and `message`.
