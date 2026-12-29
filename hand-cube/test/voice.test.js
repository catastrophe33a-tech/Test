const test = require('node:test'), ok = require('node:assert/strict');
require('../page/voice.js'); const V = globalThis.CubeVoice;
const cases = {
  'كبّر المكعب': { do: 'size', by: 1.25 }, 'كبره': { do: 'size', by: 1.25 }, 'صغّره شوية': { do: 'size', by: 0.8 }, 'خليه ستين ملم': { do: 'size', mm: 60 }, 'كبره ل 60 ملم': { do: 'size', mm: 60 },
  'الحجم خمسة وسبعين': { do: 'size', mm: 75 }, 'الحجم 6 سم': { do: 'size', mm: 60 }, 'رقّم الوجوه': { do: 'nums', on: true }, 'شيل الأرقام': { do: 'nums', on: false },
  'وجه ثلاثة': { do: 'face', face: 3 }, 'الوجه الثاني': { do: 'face', face: 2 }, 'رقم ٤': { do: 'face', face: 4 },
  'اسحب وجه ثلاثة لجوه': { do: 'pull', face: 3, mm: 0 }, 'اسحب الوجه 3 لجوه 12 ملم': { do: 'pull', face: 3, mm: 12 }, 'ادفع وجه واحد عشرة ملم': { do: 'pull', face: 1, mm: 10 }, 'اسحبه لجوه': { do: 'pull', face: 0, mm: 0 },
  'رجّع الوجه': { do: 'pull', face: 0, back: true }, 'اخرم وجه خمسة': { do: 'pull', face: 5, through: true },
  'دوّر الحواف': { do: 'round', by: 0.25 }, 'الحواف خمسين بالمية': { do: 'round', to: 0.5 }, 'الحواف ٣٠٪': { do: 'round', to: 0.3 }, 'رجّع الحواف حادة': { do: 'round', to: 0 },
  'لفه': { do: 'spin', on: true }, 'وگّف اللف': { do: 'spin', on: false }, 'وقف': { do: 'spin', on: false }, 'لفه يمين': { do: 'turn', way: 'right' }, 'دوره لجوه': { do: 'turn', way: 'down' },
  'جمّد': { do: 'freeze', on: true }, 'فكه': { do: 'freeze', on: false }, 'تراجع': { do: 'undo' }, 'من جديد': { do: 'reset' }, 'اطبعه': { do: 'print', on: true }, 'افتح لوحة الطباعة': { do: 'print', on: true }, 'سد لوحة الطباعة': { do: 'print', on: false }, 'نزّل الملف': { do: 'download' },
  'print': { do: 'print', on: true }, 'Bigger.': { do: 'size', by: 1.25 }, 'push face 3': { do: 'pull', face: 3, mm: 0 }, 'قرّبه': { do: 'zoom', by: 1.25 }
};
for (const s in cases) test(s, () => ok.deepEqual(V.orders(s), [cases[s]]));
test('two orders in one sentence', () => ok.deepEqual(V.orders('كبره وبعدين اطبعه').map(o => o.do), ['size', 'print']));
test('ordinary talk does nothing', () => { for (const s of ['السلام عليكم شلونكم', 'اليوم الجو حلو', 'هذا المكعب حلو', 'عندي ثلاثة أسئلة', '']) ok.deepEqual(V.orders(s), [], s); });
test('second guess is used when the first means nothing', () => ok.equal(V.choose(['كبير المكعب', 'كبر المكعب']).orders[0].do, 'size'));
