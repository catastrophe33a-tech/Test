# Instructions for this repository

## Fonts

The owner supplied the fonts in `fonts/` to be used every time. For any new page, design, image, video or document, use these instead of system fonts or fonts from elsewhere, unless the owner asks for something different.

| Use | Font | Files |
|---|---|---|
| Body text, buttons, forms, numbers (Arabic and English) | Cairo, 200 to 1000 | `fonts/cairo/` |
| Large Arabic titles | Aref Ruqaa, 400 and 700 | `fonts/aref-ruqaa/` |
| Short decorative English, such as a name or signature | Great Vibes, 400 | `fonts/great-vibes/` |
| Heavy modern Arabic titles, restricted (see below) | Qatar2022 Arabic, 100 to 900 | `fonts/restricted/qatar2022-arabic/` |
| Arabic poster titles, restricted (see below) | EYEN Ammon, Bold only | `fonts/restricted/eyen-ammon/` |
| Decorative Latin titles, restricted (see below) | The "Traced" fonts, one weight each | `fonts/restricted/traced-*/` |

The roles are defaults. A font the owner names for a piece of work wins.

- **Web:** `fonts/fonts.css` declares the three free fonts and `fonts/restricted/restricted.css` the restricted ones. Copy the files a page needs into its own folder, because `fonts/` is not served by the apps here. Keep each font's `OFL.txt` beside it.
- **Images, video and PDF:** use the `.ttf` files.
- **Missing letters:** Great Vibes has no Arabic. EYEN Ammon has no English letters and no پ چ ڤ گ ژ ک ی. Cairo and Qatar2022 have no Kurdish ە ێ ۆ ڵ ڕ. Aref Ruqaa has all of these. Always give a fallback, for example `font-family: "EYEN Ammon", "Cairo", sans-serif`.
- **Existing projects:** don't change the fonts of finished work, `shawasify/` included, unless asked.

### Restricted fonts

None of these came with a licence. Qatar2022 Arabic says "Exclusively designed for FIFA. All rights reserved." EYEN Ammon says "Copyright (c) 2016 eyen design. All rights reserved."

Use them for private drafts. Before putting any of them in anything public or commercial, tell the owner about the rights and get their yes. Otherwise use Cairo or Aref Ruqaa.

### Traced fonts

Drawn from screenshots the owner sent, for large titles only. Pick one when the owner asks for it or for that look. `fonts/restricted/traced-fonts.png` shows them all. The artwork belongs to its designers.

| Font | Look | Has | After |
|---|---|---|---|
| Traced Stripes | Black blocks with fine stripes | A–Z, 0–9, `& ? ! ; : . , $ £` | New Alphabet, Rosmarie Tissi, 1972 |
| Traced Deco | Art Deco, thick and hairline | A–Z | Designer unknown |
| Traced Kilim | Turkish kilim motifs | A–Z without Q W X, plus Ç Ğ İ Ö Ş Ü | Designer unknown |
| Traced Ink Tiles | Black organic shapes | A–Z without V | Designer unknown |
| Traced Ampersands | Six ampersands and a hand | Type `1` to `6`, `&` or `☞` | Ampersand Poster, Sahil Mengji |
| Traced Overprint | Overlapping red, green and blue shapes (colour font) | A–Z | Designer unknown |
| Traced Cutout | Orange paper cutouts (colour font) | a–z, `&` | Orange Alphabet Poster, Cyrus Highsmith, 2014 |
| Traced Cutout Mono | The same letters in one colour | a–z, `&` | As above |

- None has Arabic. Capitals and small letters give the same shapes. Use Cairo as the fallback for everything missing.
- The two colour fonts keep their own colours and ignore CSS `color`. Browsers show them; some design programs show a plain version.
- The hairlines in Traced Deco look faint below about 100px, and the stripes in Traced Stripes below about 40px.
