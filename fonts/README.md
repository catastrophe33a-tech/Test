# Fonts: how to use them

Moved here from `CLAUDE.md` so that it is read when a piece of work needs it. Which font does which job is in the root `CLAUDE.md`.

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
