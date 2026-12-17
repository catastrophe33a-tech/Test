export type Digits = 'arab' | 'latn';
export type Tone = 'standard' | 'grave';
export type Category = 'news' | 'analysis' | 'opinion' | 'investigation';
export type Format = 'factcheck' | 'explainer' | 'breaking';
export type LabelKey = Category | Format;

export interface Transition {type: 'fade' | 'slide' | 'wipe' | 'push' | 'none' | 'cut'; duration?: number; direction?: 'from-left' | 'from-right' | 'from-top' | 'from-bottom'}
export interface Sfx {at: number; src: string; gain?: number}

export interface Scene {
  id: string;
  type: string;
  duration: number;
  props: Record<string, any>;
  claim?: string | string[];
  vo?: string;
  transition?: Transition;
  sfx?: Sfx[];
  background?: string;
  notes?: string;
  previewAt?: number;
}

export interface ReelMeta {
  title: string;
  slug?: string;
  template?: string;
  category?: Category;
  format?: Format;
  author?: string;
  /** legacy single label (older / synthetic reels) */
  label?: LabelKey;
  tone?: Tone;
  digits?: Digits;
  synthetic?: boolean;
  handle?: string;
  voiceover?: string;
  voiceoverGain?: number;
  captions?: boolean;
  progress?: boolean;
  fps?: number;
}

export interface Caption {text: string; start: number; end: number}

export interface Reel {meta: ReelMeta; theme?: Record<string, string>; scenes: Scene[]}

export interface ReelInput {
  [k: string]: unknown;
  reel: Reel;
  captions?: Caption[];
  guides?: boolean;
  sceneId?: string;
}
