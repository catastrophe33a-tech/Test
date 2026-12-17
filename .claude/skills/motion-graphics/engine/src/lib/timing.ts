import type {SceneBase, Storyboard} from './types';

export const DEFAULT_TRANSITION_SEC = 0.5;

export const transitionSec = (s: SceneBase, index: number) =>
  index === 0 || !s.transition || s.transition.type === 'none' ? 0 : s.transition.duration ?? DEFAULT_TRANSITION_SEC;

/** Start time (seconds) of every scene on the master timeline, accounting for transition overlaps. */
export function sceneStarts(sb: Storyboard): number[] {
  const starts: number[] = [];
  let cursor = 0;
  sb.scenes.forEach((s, i) => {
    cursor -= transitionSec(s, i);
    starts.push(cursor);
    cursor += s.duration;
  });
  return starts;
}

export function totalSeconds(sb: Storyboard): number {
  const starts = sceneStarts(sb);
  const last = sb.scenes.length - 1;
  return last < 0 ? 1 : starts[last] + sb.scenes[last].duration;
}

/** Validation used by the composition and by scripts/validate.mjs. Returns human-readable problems. */
export function validateStoryboard(sb: Storyboard, knownTypes: string[]): string[] {
  const errs: string[] = [];
  if (!sb?.scenes?.length) errs.push('storyboard.scenes is empty');
  const ids = new Set<string>();
  sb.scenes?.forEach((s, i) => {
    const where = `scene[${i}] (${s.id ?? 'no id'})`;
    if (!s.id) errs.push(`${where}: missing id`);
    if (ids.has(s.id)) errs.push(`${where}: duplicate id`);
    ids.add(s.id);
    if (!knownTypes.includes(s.type)) errs.push(`${where}: unknown type "${s.type}" (known: ${knownTypes.join(', ')})`);
    if (!(s.duration > 0)) errs.push(`${where}: duration must be > 0 seconds`);
    const tr = transitionSec(s, i);
    if (i > 0 && tr >= Math.min(s.duration, sb.scenes[i - 1].duration)) errs.push(`${where}: transition (${tr}s) must be shorter than this and previous scene`);
  });
  return errs;
}
