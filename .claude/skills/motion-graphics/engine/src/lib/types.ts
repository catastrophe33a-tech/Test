// Storyboard schema. Everything a viewer sees is data here, so text stays editable
// and animation stays configurable without touching component code.

export type Format = '16:9' | '9:16' | '1:1';

export type EaseName =
  | 'linear' | 'outCubic' | 'inOutCubic' | 'outQuart' | 'outExpo' | 'inOutExpo'
  | 'outBack' | 'inOutSine' | 'outQuint' | 'snap' | 'editorial';

export type TransitionType = 'none' | 'fade' | 'slide' | 'wipe' | 'push' | 'flash' | 'paper';

export interface TransitionSpec {
  type: TransitionType;
  /** seconds */
  duration?: number;
  direction?: 'from-left' | 'from-right' | 'from-top' | 'from-bottom';
}

export interface CameraKey { x?: number; y?: number; scale?: number; rotate?: number }
export interface CameraSpec {
  from?: CameraKey;
  to?: CameraKey;
  ease?: EaseName;
  /** subtle handheld drift, 0..1 */
  drift?: number;
}

export interface SfxCue {
  /** seconds from scene start */
  at: number;
  /** file under the project dir (e.g. audio/sfx/whoosh.wav) or a library name (whoosh, pop, click, tick, impact, riser, swoosh-down, type) */
  src: string;
  gain?: number;
}

export interface Theme {
  bg: string; ink: string; muted: string; accent: string; accent2: string;
  paper: string; grid: string; positive: string; negative: string;
  fontDisplay: string; fontBody: string; fontSerif: string; fontMono: string;
  grain: number; vignette: number;
}

export interface SceneBase {
  id: string;
  type: string;
  /** seconds */
  duration: number;
  /** transition INTO this scene from the previous one */
  transition?: TransitionSpec;
  camera?: CameraSpec;
  sfx?: SfxCue[];
  /** voiceover line covered by this scene; used for timing and notes */
  vo?: string;
  /** free-form notes for the editor / storyboard sheet */
  notes?: string;
  background?: 'theme' | 'paper' | 'transparent' | string;
  props: Record<string, any>;
  /** per-aspect-ratio prop overrides, shallow-merged into props: {"9:16": {"title": "Shorter"}} */
  overrides?: Partial<Record<Format, Record<string, any>>>;
  /** seconds into the scene used for the preview still */
  previewAt?: number;
}

export interface Storyboard {
  meta: {
    title: string;
    fps?: number;
    format?: Format;
    direction?: 'ltr' | 'rtl';
    theme?: string;
    /** project-relative voiceover file */
    voiceover?: string;
    voiceoverGain?: number;
    music?: {src: string; gain?: number; duckTo?: number};
  };
  theme?: Partial<Theme>;
  scenes: SceneBase[];
}

export interface MainProps {
  storyboard: Storyboard;
  /** render only one scene (for inserting between B-roll clips) */
  sceneId?: string;
  format?: Format;
  /** render with transparent background where the scene allows (overlay use) */
  alpha?: boolean;
  [key: string]: unknown;
}
