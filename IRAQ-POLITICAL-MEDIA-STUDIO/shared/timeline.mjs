// Shared, dependency-free timeline maths used by BOTH the Remotion engine and the Node pipeline,
// so the durations the CLI reports and the frames Remotion renders can never disagree.

export const DEFAULT_TRANSITION = 0.35;

/** Seconds -> whole frames (round to nearest frame). */
export const toFrames = (sec, fps) => Math.max(1, Math.round(sec * fps));

/** Transition (in frames) INTO scene i. The first scene never has one. */
export function transitionFrames(scenes, i, fps) {
  if (i === 0) return 0;
  const t = scenes[i].transition;
  if (!t || t.type === 'none' || t.type === 'cut') return 0;
  return toFrames(t.duration ?? DEFAULT_TRANSITION, fps);
}

/**
 * Lay scenes out on the reel timeline. Transitions overlap neighbouring scenes (TransitionSeries semantics),
 * so total = sum(scene frames) - sum(transition frames).
 * Returns {total, scenes:[{id, from, frames, transitionIn, start, end}]} (start/end in seconds).
 */
export function layout(scenes, fps) {
  let cursor = 0;
  const out = scenes.map((s, i) => {
    const frames = toFrames(s.duration, fps);
    const tin = transitionFrames(scenes, i, fps);
    const from = cursor - tin;
    cursor = from + frames;
    return {id: s.id, type: s.type, from, frames, transitionIn: tin, start: from / fps, end: (from + frames) / fps};
  });
  return {fps, total: Math.max(1, cursor), seconds: cursor / fps, scenes: out};
}

/** Words-per-second based caption chunks for one scene's VO (used when no VO timing file exists). */
export function captionChunks(text, {wps = 2.6, maxWords = 6, offset = 0} = {}) {
  if (!text) return [];
  const words = text.replace(/\[\[[^\]]+\]\]/g, '').split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += maxWords) {
    const w = words.slice(i, i + maxWords);
    const start = offset + i / wps;
    chunks.push({text: w.join(' '), start, end: start + w.length / wps});
  }
  return chunks;
}

/** Estimated seconds to speak `text` at `wps` words per second. */
export const speakSeconds = (text, wps = 2.6) =>
  (text ? text.replace(/\[\[[^\]]+\]\]/g, '').split(/\s+/).filter(Boolean).length : 0) / wps;
