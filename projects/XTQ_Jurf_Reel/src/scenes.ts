// XTQ Reports — editable editorial timeline
// 30 seconds × 30fps = 900 frames. Change copy/timing here.
export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 900,
  brand: {
    name: 'XTQ Reports',
    handle: '@xtqreports',
    background: '#0B0F19',
    white: '#FFFFFF',
    red: '#EF4444',
    gold: '#F59E0B',
    muted: '#9CA3AF',
    // Fonts (files in public/fonts, loaded in src/fonts.ts)
    font: "'Cairo', sans-serif",                       // body text, labels, Latin UI
    display: "'EYEN Ammon', 'Cairo', sans-serif",      // titles, dates, big numbers
    calligraphy: "'Aref Ruqaa', 'Cairo', serif",       // kickers and the closing question
    script: "'Great Vibes', cursive",                  // Latin only: "Reports" in the wordmark
  },
  safeArea: { top: 190, bottom: 260, side: 84 },
};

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
    id: '2014', from: 120, duration: 150, date: 'أكتوبر 2014',
    title: 'استعادة المنطقة من تنظيم داعش',
    body: 'ضمن عملية عاشوراء، ثم بقيت المنطقة مغلقة أمنياً.',
    accent: 'gold', visual: 'timeline',
  },
  {
    id: '2026', from: 270, duration: 150, date: 'نوفمبر 2026',
    title: 'قرار بدخول القوات المسلحة',
    body: 'الحكومة أعلنت مهلة لخروج كتائب حزب الله، بعد تحقيق بشأن شبهات مرتبطة بتهريب النفط.',
    accent: 'red', visual: 'pipeline',
  },
  {
    id: 'decision', from: 420, duration: 180, date: '15–17 ديسمبر 2026',
    title: 'إلغاء تشكيلات عسكرية',
    body: 'إلغاء قيادة عمليات الجزيرة والألوية 45 و46 و47، مع توجيه الفرقة المدرعة التاسعة باتجاه المنطقة.',
    accent: 'gold', visual: 'breaking',
  },
  {
    id: 'implementation', from: 600, duration: 150, kicker: 'ما الذي نعرفه عن التنفيذ؟',
    title: 'إعادة إلحاق المنتسبين',
    body: 'القرار نصّ على التحاق منتسبي الألوية بتشكيلات أخرى في هيئة الحشد الشعبي خلال مهلة محددة.',
    accent: 'red', visual: 'transfer',
  },
  {
    id: 'outro', from: 750, duration: 150, kicker: 'XTQ REPORTS',
    title: 'المهلة تنتهي الجمعة..',
    body: 'برأيك: نهاية ملف لو إعادة تموضع؟',
    accent: 'gold', visual: 'question',
  },
];
