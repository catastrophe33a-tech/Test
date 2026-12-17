import type {SceneFC} from './Stage';
import {Hook, Headline, Quote, DocumentScene, Verdict, Cta} from './TextScenes';
import {Stat, Bars, Timeline} from './DataScenes';
import {MapScene} from './MapScene';
import {Broll} from './BrollScene';

/** Scene type -> component. Keep in sync with pipeline/lib/schema.mjs SCENE_TYPES (a test checks it). */
export const SCENES: Record<string, SceneFC> = {
  hook: Hook,
  headline: Headline,
  stat: Stat,
  bars: Bars,
  timeline: Timeline,
  quote: Quote,
  document: DocumentScene,
  map: MapScene,
  verdict: Verdict,
  broll: Broll,
  cta: Cta,
};
