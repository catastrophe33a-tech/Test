// Turns a spoken sentence into orders for the cube. Iraqi and standard Arabic, and simple English.
(function (root) {
  'use strict';
  function plain(s) {
    return ' ' + String(s).toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[گک]/g, 'ك').replace(/چ/g, 'ج').replace(/پ/g, 'ب').replace(/ی/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[%٪]/g, ' بالميه ')
      .replace(/(\d)\.(?!\d)/g, '$1 ').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(^|[^\d])\./g, '$1 ').replace(/ +/g, ' ').trim() + ' ';
  }
  const WORDS = {
    1: 'واحد|وحده|الاول|الاولي|اول|one', 2: 'اثنين|ثنين|اثنان|ثاني|الثاني|two', 3: 'ثلاثه|ثلاث|تلاته|ثالث|الثالث|three', 4: 'اربعه|اربع|رابع|الرابع|four',
    5: 'خمسه|خمس|خامس|الخامس|five', 6: 'سته|ست|سادس|السادس|six', 7: 'سبعه|سبع|seven', 8: 'ثمانيه|ثمان|ثمانيه|eight', 9: 'تسعه|تسع|nine', 10: 'عشره|عشر|ten',
    15: 'خمسطعش|خمسه عشر|fifteen', 20: 'عشرين|عشرون|twenty', 30: 'ثلاثين|ثلاثون|thirty', 40: 'اربعين|اربعون|forty', 50: 'خمسين|خمسون|نص|نصف|half|fifty',
    60: 'ستين|ستون|sixty', 70: 'سبعين|سبعون|seventy', 80: 'ثمانين|ثمانون|eighty', 90: 'تسعين|تسعون|ninety', 100: 'ميه|مايه|hundred'
  };
  const NUMBER = {}; for (const n in WORDS) for (const w of WORDS[n].split('|')) NUMBER[w] = +n;
  // The numbers in the sentence, each with the unit said after it.
  function numbers(t) {
    const w = t.replace(/ خمسه عشر /g, ' 15 ').trim().split(' '), out = [];
    const val = x => /^\d+(\.\d+)?$/.test(x) ? +x : NUMBER[x] ?? NUMBER[x.replace(/^(ل|ب)(?=.{3})/, '')];
    for (let i = 0; i < w.length; i++) {
      let n = val(w[i]); if (n === undefined) continue;
      if (n < 10 && w[i + 1] && w[i + 1][0] === 'و' && val(w[i + 1].slice(1)) >= 20) { n += val(w[i + 1].slice(1)); i++; }
      const u = w[i + 1] || '';
      out.push({ n, mm: /^(ملم|مم|ملي|مليم|ميلي|mm|milli)/.test(u) ? n : /^(سم|سنتي|سانتي|cm|centi)/.test(u) ? n * 10 : 0 });
    }
    return out;
  }
  const say = list => new RegExp(' (?:و|ف)?(?:ال|لل|بال|ل|ب)?(?:' + list + ') ');
  const R = {
    undo: say('تراجع|تراجعي|ارجع خطوه|رجع خطوه|undo'), reset: say('من جديد|من الاول|صفره|reset|restart'),
    off: say('سد|سدها|سده|اغلق|اقفل|شيل|شيلها|اخفي|خفي|ضم|بدون|طفي|بلا|hide|close|off|no'),
    load: say('نزل|نزله|نزلي|تنزيل|حمل|حمله|احفظ|ملف|stl|اس تي ال|download|save'), print: say('اطبع|اطبعه|اطبعها|طباعه|طابعه|لوحه|print|printer'),
    nums: say('ارقام|رقم وجوه|رقم الوجوه|ترقيم|رقمها|numbers'),
    edge: say('حواف|حافه|حافات|زوايا|زاويه|حروف|edge|edges|corners?'), sharp: say('حاده|حاد|عدله|مربعه|رجع|sharp|square'), less: say('اقل|شويه اقل|نقص|less'),
    face: say('وجه|الوجه|وش|face'), digit: say('رقم|number'),
    through: say('نافذ|اخرم|اخرمه|خرم|اثقب|اثقبه|ثقب|للاخر|لاخر|through|hole'),
    into: say('اسحب|اسحبه|سحب|ادفع|ادفعه|دفع|جوه|جوا|داخل|push|pull|in|inside'), out: say('رجع|رجعه|ارجع|رده|طلع|طلعه|بره|برا|خارج|out|back'),
    free: say('فك|فكه|حرر|حرره|فك التجميد|unfreeze'), freeze: say('جمد|جمده|تجميد|ثبت|ثبته|freeze'),
    stop: say('وكف|وكفه|وقف|وقفه|اوقف|اوكف|توقف|stop'), turn: say('لف|لفه|لفها|دور|دوره|دورها|افتر|فره|فتله|اقلب|اقلبه|turn|rotate|spin'),
    right: say('يمين|اليمين|يمنه|right'), left: say('يسار|اليسار|يسره|left'), up: say('فوك|فوق|up'), down: say('جوه|جوا|تحت|down'),
    big: say('كبر|كبره|كبرها|اكبر|تكبير|زيد|زيده|bigger|larger'), small: say('صغر|صغره|صغرها|اصغر|تصغير|smaller'), size: say('حجم|حجمه|قياس|قياسه|خليه|سويه|size'),
    near: say('قرب|قربه|اقرب|closer'), far: say('بعد|بعده|ابعد|farther|further')
  };
  function one(t) {
    const has = k => R[k].test(t), nums = numbers(t), len = nums.find(x => x.mm);
    if (has('undo')) return { do: 'undo' };
    if (has('reset')) return { do: 'reset' };
    if (has('nums')) return { do: 'nums', on: !has('off') };
    if (has('load')) return { do: 'download' };
    if (has('print')) return { do: 'print', on: !has('off') };
    if (has('edge')) return has('sharp') || has('off') ? { do: 'round', to: 0 } : nums.length ? { do: 'round', to: Math.min(100, nums[0].n) / 100 } : { do: 'round', by: has('less') ? -0.2 : 0.25 };
    const named = has('face') || has('digit'), pick = nums.find(x => !x.mm && x.n >= 1 && x.n <= 6 && x.n % 1 === 0), face = named && pick ? pick.n : 0;
    const way = ['right', 'left', 'up', 'down'].find(has);
    if (!named && has('turn')) return way ? { do: 'turn', way } : { do: 'spin', on: !has('stop') };
    if (has('through')) return { do: 'pull', face, through: true };
    if (has('into') && !has('big') && !has('small')) { const mm = len || nums.find(x => x !== pick || !named); return { do: 'pull', face, mm: mm ? mm.n && (mm.mm || mm.n) : 0 }; }
    if (has('out')) return { do: 'pull', face, back: true };
    if (named) return face ? { do: 'face', face } : null;
    if (has('free')) return { do: 'freeze', on: false };
    if (has('freeze')) return { do: 'freeze', on: true };
    if (has('stop')) return { do: 'spin', on: false };
    const mm = len ? len.mm : (nums.find(x => x.n >= 15) || {}).n;
    if (mm && (has('size') || has('big') || has('small'))) return { do: 'size', mm };
    if (has('big')) return { do: 'size', by: 1.25 };
    if (has('small')) return { do: 'size', by: 0.8 };
    if (has('near')) return { do: 'zoom', by: 1.25 };
    if (has('far')) return { do: 'zoom', by: 0.8 };
    return null;
  }
  // Several orders in one breath: "كبره وبعدين اطبعه"
  const orders = s => plain(s).split(/ (?:و?بعدين|و?بعدها|ثم|then) /).map(p => one(' ' + p.trim() + ' ')).filter(Boolean);
  // The browser offers a few guesses of what was said; the first one that means something wins.
  function choose(guesses) { for (const g of guesses) { const o = orders(g); if (o.length) return { text: g, orders: o }; } return { text: guesses[0] || '', orders: [] }; }
  root.CubeVoice = { orders, choose };
})(typeof window !== 'undefined' ? window : globalThis);
