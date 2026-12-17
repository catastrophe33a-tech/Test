// XTQ Reports — editable editorial timeline
// 30 seconds × 30fps = 900 frames. Change copy/timing here.
//
// Studio integration: identity (name, handle, palette, fonts, safe area) now comes from the studio's
// single source of truth, brand/brand.json + brand/tokens.json, instead of hard-coded values. The original
// values are kept in IMPORT.md. Timing below is unchanged from the imported project; copy edits for the studio
// house style (2026-12-17) are listed in IMPORT.md.
import tokens from '../../../brand/tokens.json';
import brandJson from '../../../brand/brand.json';

export const VIDEO = {
  width: tokens.canvas.width,
  height: tokens.canvas.height,
  fps: tokens.canvas.fps,
  durationInFrames: 900,
  /** Studio editorial category: chip "خبر" in the brand frame. One of news | analysis | opinion | investigation. */
  category: 'news' as 'news' | 'analysis' | 'opinion' | 'investigation',
  /** On-screen digits: 'arab' (١٢٣, studio default) or 'latn' (123). The copy below stays as written. */
  digits: 'arab' as 'arab' | 'latn',
  brand: {
    name: brandJson.account.displayName,
    handle: brandJson.account.handle,
    background: tokens.color.ink,
    white: tokens.color.text,
    red: tokens.color.accent,
    gold: tokens.color.signal,
    muted: tokens.color.muted,
    font: tokens.font.display,
    bodyFont: tokens.font.body,
  },
  safeArea: tokens.canvas.safeArea,
};

/** Copy may use \n for manual line breaks (kept short for 9:16; the house-style lint checks each line). */
export type Scene = {
  id: string;
  from: number;
  duration: number;
  kicker?: string;
  date?: string;
  title: string;
  body?: string;
  accent?: 'red' | 'gold';
  visual: 'map' | 'timeline' | 'pipeline' | 'breaking' | 'transfer' | 'question';
};

export const SCENES: Scene[] = [
  {
    id: 'hook', from: 0, duration: 120, kicker: 'ملف جرف الصخر',
    title: '12 سنة من الإغلاق الأمني..',
    body: 'شنو قصة جرف الصخر؟',
    accent: 'red', visual: 'map',
  },
  {
    id: '2014', from: 120, duration: 150, date: '2014',
    title: 'استعادة المنطقة من تنظيم داعش',
    body: 'ثم بقيت المنطقة مغلقة\nأمنياً منذ ذلك الحين.',
    accent: 'gold', visual: 'timeline',
  },
  {
    id: '2026', from: 270, duration: 150, date: 'تشرين الثاني 2026',
    title: 'قرار بدخول القوات المسلحة',
    body: 'مهلة حكومية لخروج كتائب\nحزب الله، بعد تحقيق\nفي شبهات تهريب نفط.',
    accent: 'red', visual: 'pipeline',
  },
  {
    id: 'decision', from: 420, duration: 180, date: '15–17 كانون الأول 2026',
    title: 'إلغاء تشكيلات عسكرية',
    body: 'قيادة عمليات الجزيرة\nوالألوية 45 و46 و47،\nوتوجيه الفرقة المدرعة\nالتاسعة للمنطقة.',
    accent: 'gold', visual: 'breaking',
  },
  {
    id: 'implementation', from: 600, duration: 150, kicker: 'ما الذي نعرفه عن التنفيذ؟',
    title: 'إعادة إلحاق المنتسبين',
    body: 'نصّ القرار على التحاق\nالمنتسبين بتشكيلات أخرى\nفي الحشد الشعبي خلال مهلة.',
    accent: 'red', visual: 'transfer',
  },
  {
    id: 'outro', from: 750, duration: 150, kicker: 'XTQ REPORTS',
    title: 'المهلة تنتهي الجمعة..',
    body: 'برأيك: نهاية ملف لو إعادة تموضع؟',
    accent: 'gold', visual: 'question',
  },
];
