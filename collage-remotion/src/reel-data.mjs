// Storyboard for the reel. Without a voice recording each line's length is estimated
// from its word count; set `d` (seconds) on a line to override it.
const BATHA = [45.95, 31.12];
const JURF = [44.21, 32.86];
export const places = {BATHA, JURF, BAGHDAD: [44.36, 33.31], BASRA: [47.78, 30.51]};

const lines = [
  {id: 'date', say: '21 ديسمبر 2026', d: 2.8, bg: '#16130F', visual: 'date', words: [['21.12.2026', 0.2, 1]], sfx: [['type', 0.2], ['type', 0.35], ['type', 0.5], ['hit', 0.8]]},
  {id: 'province', say: 'جنوب العراق، محافظة ذي قار', bg: '#1E4B57', visual: 'map', cam: [[44, 33, 2600], [46, 31.5, 6500]], pins: ['BATHA:ذي قار'], words: [['ذي قار', 0.7, 1]], sfx: [['whoosh', 0]]},
  {id: 'road', say: 'على طريق بغداد – البصرة الدولي، قرب منطقة البطحاء', bg: '#1E4B57', visual: 'map', cam: [[46, 31.8, 6500], [45.95, 31.3, 11000]], pins: ['BAGHDAD:بغداد', 'BASRA:البصرة', 'BATHA:البطحاء'], road: 1, words: [['طريق بغداد – البصرة', 0.4, 0], ['البطحاء', 2.6, 1]], sfx: [['hit', 2.6]]},
  {id: 'strike', say: '', d: 2.4, bg: '#C9A227', visual: 'strike', words: [], sfx: [['drone', 0], ['boom', 1.2]]},
  {id: 'how', say: 'حسب شهود، طائرة مسيّرة حلّقت بارتفاع منخفض واخترقت النافذة الخلفية لسيارة مدنية', bg: '#C8501E', visual: 'path', words: [['ارتفاع منخفض', 1.4, 0], ['النافذة الخلفية', 3.3, 1]], sfx: [['whoosh', 1.4], ['hit', 3.3]]},
  {id: 'toll', say: 'النتيجة: أربعة قتلى', d: 2, bg: '#16130F', visual: 'number', words: [['قتلى', 0.5, 1]], sfx: [['hit', 0.3]]},
  {id: 'who', say: 'قيادي بارز بكتائب حزب الله، أبو صالح الحلفي، وثلاثة إيرانيين', bg: '#C8501E', visual: 'photos', photos: ['صورة أبو صالح الحلفي'], shadows: 3, words: [['أبو صالح الحلفي', 1.7, 1], ['+ 3 إيرانيين', 3.2, 0]], sfx: [['shutter', 0.2], ['shutter', 3.2]]},
  {id: 'gov', say: 'حكومة علي الزيدي أدانت الضربة وفتحت تحقيق فوري', bg: '#4A2F63', visual: 'photos', photos: ['صورة علي الزيدي'], words: [['إدانة', 1.0, 0], ['تحقيق فوري', 2.4, 1]], sfx: [['whoosh', 0], ['hit', 2.4]]},
  {id: 'blame', say: 'الكتائب اتهمت أمريكا وإسرائيل، ومسؤول أمريكي أكد التنفيذ لأكسيوس', bg: '#4A2F63', visual: 'photos', photos: ['قصاصة بيان الكتائب', 'قصاصة خبر أكسيوس'], words: [['اتهام: أمريكا وإسرائيل', 0.6, 0], ['مسؤول أمريكي أكد التنفيذ', 2.3, 1]], sfx: [['shutter', 0.1], ['shutter', 2.1]]},
  {id: 'why', say: 'بس شنو السبب؟', d: 1.7, bg: '#B3201A', visual: 'question', words: [['شنو السبب؟', 0.1, 0]], sfx: [['hit', 0.05]]},
  {id: 'timing', say: 'ليش انضربت السيارة بهذا التوقيت تحديداً؟', bg: '#B3201A', visual: 'question', words: [['ليش هسه؟', 0.3, 0]], sfx: [['tick', 0.3], ['tick', 0.8], ['tick', 1.3], ['tick', 1.8]]},
  {id: 'rewind', say: '', d: 2.2, bg: '#16130F', visual: 'rewind', words: [], sfx: [['rewind', 0], ['hit', 1.8]]},
  {id: 'jurf', say: 'حتى نجاوب، لازم نرجع ثلاث أيام لورا، إلى جرف الصخر', bg: '#1C5B45', visual: 'map', cam: [[44.4, 32.9, 4500], [44.25, 32.95, 15000]], pins: ['BAGHDAD:بغداد', 'JURF:جرف الصخر'], words: [['18 ديسمبر', 1.2, 0], ['جرف الصخر', 2.6, 1]], sfx: [['whoosh', 0], ['hit', 2.6]]},
  {id: 'deadline', say: 'يوم 18 ديسمبر انتهت المهلة الحكومية لانسحاب كتائب حزب الله من المنطقة', bg: '#1C5B45', visual: 'calendar', words: [['انتهت المهلة', 1.4, 1]], sfx: [['tick', 0.2], ['tick', 0.6], ['tick', 1.0], ['hit', 1.4]]},
  {id: 'seized', say: 'وانضبطت مسيّرات وصواريخ تعود للكتائب', bg: '#C9A227', visual: 'photos', photos: ['صورة المضبوطات', 'صورة المسيّرات'], words: [['مسيّرات وصواريخ', 0.7, 1]], sfx: [['shutter', 0.1], ['shutter', 0.5]]},
  {id: 'brigades', say: 'وصدر قرار بحل ألوية الكتائب 45 و46 و47 ودمج عناصرها بالحشد', bg: '#4A2F63', visual: 'brigades', words: [['حل الألوية', 0.8, 1]], sfx: [['scratch', 1.6], ['scratch', 2.1], ['scratch', 2.6]]},
  {id: 'army', say: 'ودخل الجيش جرف الصخر، والزيدي زارها بنفسه', bg: '#1E4B57', visual: 'photos', photos: ['صورة المدرعات', 'زيارة الزيدي'], words: [['الجيش دخل', 0.5, 1]], sfx: [['rumble', 0]]},
  {id: 'files', say: 'والملفات المعلّقة من سنين انفتحت من جديد', bg: '#1E4B57', visual: 'photos', photos: ['صورة أرشيف وملفات'], words: [['ملفات عمرها سنين', 0.7, 0]], sfx: [['whoosh', 0]]},
  {id: 'return', say: 'أول وجبة نازحين رجعت بنفس يوم الضربة', bg: '#1C5B45', visual: 'photos', photos: ['صورة عودة العوائل'], words: [['عودة النازحين', 0.6, 0], ['بنفس اليوم', 1.9, 1]], sfx: [['shutter', 0.1]]},
  {id: 'missing', say: 'ونواب يطالبون بكشف مصير مغيبي الصقلاوية', bg: '#16130F', visual: 'photos', photos: ['صورة عوائل المغيبين'], words: [['وين المغيبين؟', 1.0, 0]], sfx: []},
  {id: 'bigger', say: 'يعني القصة أكبر من قصف سيارة بطريق سريع', bg: '#C8501E', visual: 'map', cam: [[45.95, 31.2, 12000], [45, 32.1, 5200]], pins: ['BATHA:البطحاء', 'JURF:جرف الصخر'], words: [['القصة أكبر', 0.8, 1]], sfx: [['whoosh', 0]]},
  {id: 'cards', say: 'هل الضربة راح تخلط الأوراق بعد دخول الجيش؟', bg: '#C8501E', visual: 'map', cam: [[45, 32.1, 5200], [45, 32.1, 5900]], pins: ['BATHA:البطحاء', 'JURF:جرف الصخر'], link: 1, words: [['خلط أوراق؟', 0.8, 1]], sfx: [['hit', 0.8]]},
  {id: 'phase', say: 'لو إحنا گدام مرحلة جديدة تبسط بيها الدولة سيطرتها؟', bg: '#C8501E', visual: 'photos', photos: ['علم العراق ونقطة تفتيش'], words: [['لو مرحلة جديدة؟', 0.7, 0]], sfx: [['shutter', 0.1]]},
  {id: 'end', say: 'اكتبولي رأيكم بالتعليقات', d: 3, bg: '#16130F', visual: 'end', words: [['شنو رأيك؟', 0.2, 1]], sfx: [['tick', 0.2], ['hit', 0.8]]},
];

let clock = 0;
export const reel = lines.map((l) => {
  const d = l.d ?? l.say.replace(/[–]/g, '').split(/\s+/).filter(Boolean).length / 2.4 + 0.35;
  const line = {...l, d, t: clock};
  clock += d;
  return line;
});
export const total = clock;
