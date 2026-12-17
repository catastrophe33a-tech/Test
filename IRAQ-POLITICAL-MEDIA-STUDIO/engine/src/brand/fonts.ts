// Bundled Arabic fonts (SIL OFL, @fontsource). Imported as CSS so webpack ships the woff2 files with the bundle:
// no network access at render time.
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import '@fontsource/noto-kufi-arabic/600.css';
import '@fontsource/noto-kufi-arabic/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/noto-naskh-arabic/500.css';
import '@fontsource/noto-naskh-arabic/700.css';
import {continueRender, delayRender} from 'remotion';

export const FONT_FACES: Array<[string, number]> = [
  ['Cairo', 500], ['Cairo', 700], ['Cairo', 800], ['Cairo', 900],
  ['Noto Kufi Arabic', 600], ['Noto Kufi Arabic', 700],
  ['IBM Plex Sans Arabic', 400], ['IBM Plex Sans Arabic', 500], ['IBM Plex Sans Arabic', 700],
  ['Noto Naskh Arabic', 500], ['Noto Naskh Arabic', 700],
];

const SAMPLE = 'السياسة العراقية ١٢٣ IRAQ 2025';
let started = false;

/** Block the first frame until every Arabic face (Arabic + Latin subsets) is loaded. */
export function ensureFonts() {
  if (started || typeof document === 'undefined') return;
  started = true;
  const handle = delayRender('Loading Arabic fonts');
  Promise.all(FONT_FACES.map(([f, w]) => document.fonts.load(`${w} 48px "${f}"`, SAMPLE)))
    .then(() => document.fonts.ready)
    .catch((e) => console.error('font load failed', e))
    .finally(() => continueRender(handle));
}
