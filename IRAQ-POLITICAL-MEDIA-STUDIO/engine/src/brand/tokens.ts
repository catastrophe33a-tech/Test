import type React from 'react';
import tokens from '../../../brand/tokens.json';
import brand from '../../../brand/brand.json';

export {tokens, brand};

export interface Theme {
  [k: string]: string | number;
  ink: string; inkSoft: string; paper: string; paperDeep: string; text: string; textOnPaper: string; muted: string;
  accent: string; accentSoft: string; signal: string; tigris: string; positive: string; negative: string; grid: string; scrim: string;
  fontDisplay: string; fontHeadline: string; fontBody: string; fontQuote: string; fontMono: string;
  grain: number; vignette: number;
}

/** Brand tokens -> flat theme; per-reel `theme` overrides any key. */
export function resolveTheme(overrides: Record<string, string> = {}): Theme {
  const c = tokens.color;
  return {
    ...c,
    fontDisplay: tokens.font.display, fontHeadline: tokens.font.headline, fontBody: tokens.font.body,
    fontQuote: tokens.font.quote, fontMono: tokens.font.mono,
    grain: tokens.texture.grain, vignette: tokens.texture.vignette,
    ...overrides,
  } as Theme;
}

/** A colour role or token name ("tigris", "factFalse") or a raw CSS colour. */
export function color(theme: Theme, key?: string, fallback = 'accent'): string {
  const k = key ?? fallback;
  const role = (tokens.colorRoles as Record<string, string>)[k];
  return (theme[role ?? k] as string) ?? k;
}

type TypeSpec = {size: number; weight: number; lineHeight: number; family: string};
export type TypeStyle = Exclude<keyof typeof tokens.type, '_note'>;
export function typeStyle(theme: Theme, name: TypeStyle, scale = 1): React.CSSProperties {
  const t = (tokens.type as unknown as Record<string, TypeSpec>)[name];
  const fams: Record<string, string> = {display: theme.fontDisplay, headline: theme.fontHeadline, body: theme.fontBody, quote: theme.fontQuote};
  const fam = fams[t.family] ?? theme.fontBody;
  return {fontFamily: fam, fontSize: t.size * scale, fontWeight: t.weight, lineHeight: t.lineHeight, letterSpacing: 0};
}

export const SAFE = tokens.canvas.safeArea;
