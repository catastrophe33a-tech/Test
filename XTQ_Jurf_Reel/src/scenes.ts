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
    font: 'Cairo, Tajawal, "IBM Plex Sans Arabic", sans-serif',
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
  broll: Broll;
};

// Collage B-roll layer (collage-broll-explainers visual language):
// a flat color-field slab, the user's image as a paper cut-out on top.
// Field colors follow the approved Gate 1 / visual-spec.json per scene.
export type Broll = {
  src: string;          // file in public/broll/
  field: string;        // color-field hex
  top: number;          // slab top (px)
  height: number;       // slab height (px)
  pieceWidth: number;   // cut-out width (px); height follows the image
  rotate: number;       // final rotation of the cut-out (deg)
  cutout?: boolean;     // transparent PNG: no paper border, shadow only
  soften?: number;      // blur in px, to keep foreign text unreadable
  tape?: boolean;       // masking-tape strip on the top edge
};

export const SCENES: Scene[] = [
  {
    id: 'hook', from: 0, duration: 120, kicker: 'ملف جرف الصخر',
    title: '12 سنة من الإغلاق الأمني..',
    body: 'شنو قصة جرف الصخر؟',
    accent: 'red', visual: 'map',
    broll: {src:'broll/01-hook-palms.jpg', field:'#D9A21B', top:190, height:780, pieceWidth:470, rotate:-2.5, tape:true},
  },
  {
    id: '2014', from: 120, duration: 150, date: 'أكتوبر 2014',
    title: 'استعادة المنطقة من تنظيم داعش',
    body: 'ضمن عملية عاشوراء، ثم بقيت المنطقة مغلقة أمنياً.',
    accent: 'gold', visual: 'timeline',
    broll: {src:'broll/02-2014-torn-collage.jpg', field:'#C2521F', top:190, height:610, pieceWidth:420, rotate:2},
  },
  {
    id: '2026', from: 270, duration: 150, date: 'نوفمبر 2026',
    title: 'قرار بدخول القوات المسلحة',
    body: 'الحكومة أعلنت مهلة لخروج كتائب حزب الله، بعد تحقيق بشأن شبهات مرتبطة بتهريب النفط.',
    accent: 'red', visual: 'pipeline',
    broll: {src:'broll/03-2026-refinery.jpg', field:'#1F7A7A', top:190, height:610, pieceWidth:820, rotate:-1.5, tape:true},
  },
  {
    id: 'decision', from: 420, duration: 180, date: '15–17 ديسمبر 2026',
    title: 'إلغاء تشكيلات عسكرية',
    body: 'إلغاء قيادة عمليات الجزيرة والألوية 45 و46 و47، مع توجيه الفرقة المدرعة التاسعة باتجاه المنطقة.',
    accent: 'gold', visual: 'breaking',
    broll: {src:'broll/04-decision-order.jpg', field:'#4B2A7B', top:190, height:610, pieceWidth:330, rotate:-3, soften:2.2},
  },
  {
    id: 'implementation', from: 600, duration: 150, kicker: 'ما الذي نعرفه عن التنفيذ؟',
    title: 'إعادة إلحاق المنتسبين',
    body: 'القرار نصّ على التحاق منتسبي الألوية بتشكيلات أخرى في هيئة الحشد الشعبي خلال مهلة محددة.',
    accent: 'red', visual: 'transfer',
    broll: {src:'broll/05-implementation-hands.png', field:'#1E4D3A', top:190, height:610, pieceWidth:480, rotate:0, cutout:true},
  },
  {
    id: 'outro', from: 750, duration: 150, kicker: 'XTQ REPORTS',
    title: 'المهلة تنتهي الجمعة..',
    body: 'برأيك: نهاية ملف لو إعادة تموضع؟',
    accent: 'gold', visual: 'question',
    broll: {src:'broll/06-outro-question.png', field:'#9E1C24', top:190, height:610, pieceWidth:330, rotate:4, cutout:true},
  },
];
