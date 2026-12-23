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

The roles are defaults. A font the owner names for a piece of work wins.

- **Web:** `fonts/fonts.css` declares the three free fonts and `fonts/restricted/restricted.css` the other two. Copy the files a page needs into its own folder, because `fonts/` is not served by the apps here. Keep each font's `OFL.txt` beside it.
- **Images, video and PDF:** use the `.ttf` files.
- **Missing letters:** Great Vibes has no Arabic. EYEN Ammon has no English letters and no پ چ ڤ گ ژ ک ی. Cairo and Qatar2022 have no Kurdish ە ێ ۆ ڵ ڕ. Aref Ruqaa has all of these. Always give a fallback, for example `font-family: "EYEN Ammon", "Cairo", sans-serif`.
- **Existing projects:** don't change the fonts of finished work, `shawasify/` included, unless asked.

### Restricted fonts

Both came without a licence. Qatar2022 Arabic says "Exclusively designed for FIFA. All rights reserved." EYEN Ammon says "Copyright (c) 2016 eyen design. All rights reserved."

Use them for private drafts. Before putting either in anything public or commercial, tell the owner about the rights and get their yes. Otherwise use Cairo or Aref Ruqaa.
