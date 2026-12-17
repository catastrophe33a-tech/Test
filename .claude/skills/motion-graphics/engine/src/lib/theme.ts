import type {Theme} from './types';

const SANS = '"Inter", "DejaVu Sans", "Liberation Sans", sans-serif';
const DISPLAY = '"Inter Display", "Inter", "DejaVu Sans", sans-serif';
const SERIF = '"Caladea", "Liberation Serif", "DejaVu Serif", "FreeSerif", serif';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';

export const THEMES: Record<string, Theme> = {
  // Dark newsroom / political analysis
  'editorial-dark': {
    bg: '#0f1115', ink: '#f2efe8', muted: '#8a8f98', accent: '#e4572e', accent2: '#f2c14e',
    paper: '#ece6d9', grid: 'rgba(242,239,232,0.10)', positive: '#4fb286', negative: '#e4572e',
    fontDisplay: DISPLAY, fontBody: SANS, fontSerif: SERIF, fontMono: MONO, grain: 0.06, vignette: 0.45,
  },
  // Light documentary / print feel, pairs with paper collage
  'paper-light': {
    bg: '#efe9dc', ink: '#1c1b19', muted: '#6d675c', accent: '#c8361d', accent2: '#1f4e79',
    paper: '#f7f3ea', grid: 'rgba(28,27,25,0.10)', positive: '#2f7d55', negative: '#c8361d',
    fontDisplay: DISPLAY, fontBody: SANS, fontSerif: SERIF, fontMono: MONO, grain: 0.08, vignette: 0.25,
  },
  // Clean educational
  'explainer-blue': {
    bg: '#0b1d33', ink: '#ffffff', muted: '#8fa3bf', accent: '#36c5f0', accent2: '#ffcc4d',
    paper: '#f4f7fb', grid: 'rgba(255,255,255,0.08)', positive: '#3ddc97', negative: '#ff5d5d',
    fontDisplay: DISPLAY, fontBody: SANS, fontSerif: SERIF, fontMono: MONO, grain: 0.03, vignette: 0.3,
  },
};

export function resolveTheme(name?: string, overrides?: Partial<Theme>): Theme {
  return {...(THEMES[name ?? 'editorial-dark'] ?? THEMES['editorial-dark']), ...(overrides ?? {})};
}
