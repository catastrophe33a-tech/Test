import {layout, captionChunks} from '../../shared/timeline.mjs';
import {localizeDigits} from '../../shared/arabic.mjs';

/**
 * Captions for the whole reel (reel seconds).
 * With a VO timing file ({words:[{word,start,end}]} Whisper-style, produced locally by the user) captions follow
 * the real speech; otherwise each scene's `vo` is spread over the scene at the brand speaking rate.
 */
export function buildCaptions(reel, {timing = null, wps = 2.6, maxWords = 6} = {}) {
  const digits = reel.meta?.digits ?? 'arab';
  if (timing?.words?.length) {
    const out = [];
    for (let i = 0; i < timing.words.length; i += maxWords) {
      const w = timing.words.slice(i, i + maxWords);
      out.push({text: localizeDigits(w.map((x) => x.word).join(' '), digits), start: w[0].start, end: w[w.length - 1].end});
    }
    return out;
  }
  const tl = layout(reel.scenes, reel.meta?.fps ?? 30);
  return reel.scenes.flatMap((s, i) => {
    const sc = tl.scenes[i];
    const chunks = captionChunks(s.vo, {wps, maxWords, offset: sc.start + 0.2});
    return chunks.map((c) => ({...c, text: localizeDigits(c.text, digits), end: Math.min(c.end, sc.end)}));
  });
}

const ts = (sec) => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
};

/** SRT with RTL embedding marks so players keep Arabic punctuation on the correct side. */
export const toSrt = (caps) => caps.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n\u202B${c.text}\u202C\n`).join('\n');
