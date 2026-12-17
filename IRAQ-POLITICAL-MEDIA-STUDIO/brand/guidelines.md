# Brand & design system

The single source of truth is **`brand/tokens.json`** (design tokens) and **`brand/brand.json`** (identity,
voice, labels, verdicts, CTAs). The Remotion engine imports both directly (`engine/src/brand/tokens.ts`), and
the skill bridges translate them into the `motion-graphics` theme and the `documentary-production-director`
`style.json`. Edit the JSON, everything else follows.

## 1. Identity (production, approved 2026-12-17)

| | |
|---|---|
| Display name | **XTQ Reports** (no separate Arabic account name) |
| Handle | **@xtqreports** on Instagram, TikTok and YouTube (one handle everywhere: `ipms brand` checks it) |
| Logo | programmatic typographic wordmark: red bar + **XTQ** (Cairo 900) + **REPORTS** (IBM Plex 500), rendered live by `engine/src/components/Logo.tsx` (no image file) |
| Promise | السياسة العراقية… بالأرقام والمصادر (Iraqi politics, with numbers and sources) |
| Personality | calm, clear, sourced, non-partisan |
| Export metadata | artist / publisher "XTQ Reports", comment "@xtqreports" (`brand.json → exportMetadata`) |

Synthetic or demo reels (`meta.synthetic: true`) never show the real identity: the engine swaps in a grey **DEMO
SYNTHETIC** wordmark and `@demo_only`, and exports refuse them.

## 2. Colour

| token | hex | role |
|---|---|---|
| `ink` | `#0E1A24` | default background (deep night-blue, not black: keeps halftone/collage readable) |
| `inkSoft` | `#1B2A36` | cards, surfaces |
| `paper` / `paperDeep` | `#F3EDE2` / `#E4DACA` | paper scenes, collage background, documents |
| `text` | `#F7F3EC` | text on ink |
| `accent` | `#C8102E` | emphasis, breaking label, "false" verdict. Use it on one thing per frame |
| `signal` | `#E8B23A` | highlight marker, "misleading" verdict, analysis label |
| `tigris` | `#2F7F86` | data, charts, map focus, news label |
| `muted` | `#8D98A3` | sources, dates, secondary text |

**Political neutrality rule.** The palette deliberately avoids using any Iraqi party's or movement's signature colour
as a *brand* colour. Party colours appear only inside sourced data (e.g. a seat chart), defined per chart in the
reel config and labelled. Red is used as an editorial signal (emphasis, breaking, false), not as an allegiance.

Contrast: `text` on `ink` ≈ 15.8:1 and `textOnPaper` on `paper` ≈ 14:1 (WCAG AAA). `accent` on `ink` is only for
large text (≥ 56 px) or bars.

## 3. Layout (1080×1920, 30 fps)

- **Safe area:** top 220 px, bottom 420 px, left 72 px, right 150 px. Platform buttons sit on the right
  and the caption/handle on the bottom, so captions and sources stay above y = 1500. `ipms preview --guides`
  draws the safe area on the stills.
- **Grid:** 6 columns, 24 px gutter, 72 px margins.
- **RTL first:** reading starts top-right. Logo top-right, label chip top-right, source bottom-right,
  progress bar fills right → left.
- **One idea per screen**, at most about 12 Arabic words of on-screen text per beat.

## 4. Motion

Confident and restrained: `editorial` ease (fast out, soft land), 0.45 s entrances, 0.08 s stagger, 0.35 s
transitions. No playful overshoot on serious stories (casualties, violence, disasters): templates set
`tone: "grave"`, which turns off pops and SFX accents.

## 5. Editorial categories and formats (required on every reel)

Category chip (one per reel): **خبر** news (teal) · **تحليل** analysis (gold) · **رأي** opinion (grey, author named
on screen) · **تحقيق** investigation (red, legal sign-off mandatory).
Optional format chip (outlined): **تدقيق** fact-check · **شرح** explainer · **عاجل** breaking.
Set with `meta.category` / `meta.format` in `reel.json`; rules and gates in `editorial/categories.json`.

## 6. Imagery

- Real photos only from licensed or own sources, logged in `library/catalog.json` with licence and credit.
- Collage B-roll (from `collage-broll-explainers`) is for **concepts** (a "deadlock", "budget pressure"), never
  to depict a real person, event or place as if it were documentary footage.
- No AI-generated likeness of real politicians. No fabricated documents.
