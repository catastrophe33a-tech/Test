// Every sentence that depends on the card, as [English, Arabic]. Fixed text is in index.html.
// The Arabic never needs to know whether the card is for a man or a woman.
const Words = (() => {
  const LOCALE = { en: 'en-GB', ar: 'ar-IQ-u-nu-arab' };
  const utc = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d));
  const isolate = (s) => `\u2068${s}\u2069`;                                  // keeps a name's direction apart from the sentence

  return (lang) => {
    const pick = (pair) => pair[lang === 'ar' ? 1 : 0];
    const format = (options, extra = '') => new Intl.DateTimeFormat(LOCALE[lang] + extra, { timeZone: 'UTC', ...options });
    const number = (n) => new Intl.NumberFormat(LOCALE[lang]).format(n);
    const plain = (n) => new Intl.NumberFormat(LOCALE[lang], { useGrouping: false }).format(n);
    const long = { weekday: 'long', day: 'numeric', month: 'long' };
    const date = (x, options = { ...long, year: 'numeric' }) => format(options).format(utc(x));
    const weekday = (i, width = 'long') => format({ weekday: width }).format(new Date(Date.UTC(2023, 0, 1 + i)));    // 1 January 2023 was a Sunday
    const shortDay = (i) => (lang === 'ar' ? weekday(i).replace(/^ال/, '') : weekday(i, 'short'));
    const month = (m) => format({ month: 'long' }).format(new Date(Date.UTC(2023, m - 1, 1)));
    const percent = (x) => new Intl.NumberFormat(LOCALE[lang], { style: 'percent' }).format(x);

    // Arabic counts change the noun: يوم واحد, يومان, ٣ أيام, ١١ يوماً, ١٠٠ يوم
    const count = (n, one, two, few, many, other) => ({ one, two, few: `${number(n)} ${few}`, many: `${number(n)} ${many}` })[new Intl.PluralRules('ar').select(n)] ?? `${number(n)} ${other}`;
    const daysAr = (n) => count(n, 'يوم واحد', 'يومان', 'أيام', 'يوماً', 'يوم');
    const yearsAr = (n) => count(n, 'عام واحد', 'عامان', 'أعوام', 'عاماً', 'عام');
    const timesAr = (n) => count(n, 'مرة واحدة', 'مرتين', 'مرات', 'مرة', 'مرة');
    const completeAr = (n, past) => `${past ? (n > 2 ? 'اكتملت' : 'اكتمل') : n > 2 ? 'تكتمل' : 'يكتمل'} ${yearsAr(n)}`;
    const day = (n) => (n === 1 ? 'day' : 'days');

    return {
      number, plain, date, month, weekday: (i, width) => (width === 'short' ? shortDay(i) : weekday(i)),
      wish: (name) => pick(name ? [`Make a wish, ${isolate(name)}`, `أمنيتك يا\u00a0${isolate(name)}`] : ['Make a wish', 'الأمنية أولاً']),
      greeting: (name) => pick(name ? [`Happy birthday, ${isolate(name)}`, `كل عام وأنت بخير يا\u00a0${isolate(name)}`] : ['Happy birthday', 'كل عام وأنت بخير']),
      icing: () => pick(['Happy birthday', 'عيد ميلاد سعيد']),
      forWhom: (name) => pick(name ? [`For ${isolate(name)}`, `إلى ${isolate(name)}`] : ['For you', 'لك']),
      message: () => pick(['Another year of you. That’s worth a cake.', 'سنة أخرى وأنت معنا، وهذا وحده يستحق كعكة.']),

      // When the birthday is. days is negative once it has passed.
      when(name, { date: x, age, days }) {
        const who = name && isolate(name), on = date(x, long);
        if (!age) return pick(days === 0 ? ['The birthday is today.', 'عيد الميلاد اليوم.']
          : days > 0 ? [`The birthday is on ${on}.`, `عيد الميلاد يوم ${on}.`] : [`The birthday was on ${on}.`, `كان عيد الميلاد يوم ${on}.`]);
        const n = number(age);
        if (days === 0) return pick([who ? `${who} is ${n} today.` : `${n} today.`, `اليوم ${completeAr(age)}.`]);
        if (days > 0) return pick([who ? `${who} turns ${n} on ${on}.` : `Turning ${n} on ${on}.`, `${completeAr(age)} يوم ${on}.`]);
        return pick([who ? `${who} turned ${n} on ${on}.` : `Turned ${n} on ${on}.`, `${completeAr(age, true)} يوم ${on}.`]);
      },

      lighting: () => pick(['Lighting the candles…', 'جارٍ إشعال الشموع…']),
      hold: () => pick(['Press and hold until they are all out.', 'ضغطة مستمرة حتى تنطفئ كلها.']),
      progress: (out, all) => pick([`${out} of ${all} out`, `انطفأ ${number(out)} من ${number(all)}`]),
      listening: () => pick(['Blow at the microphone now.', 'حان وقت النفخ في الميكروفون.']),
      micRefused: () => pick(['The microphone is not available. Hold the button instead.', 'الميكروفون غير متاح. زر الإطفاء يؤدي الغرض.']),
      sound: (muted) => pick(muted ? ['Turn sound on', 'تشغيل الصوت'] : ['Mute sound', 'كتم الصوت']),
      cake: (kind) => ({ pistachio: ['pistachio and cherry', 'الفستق والكرز'], strawberry: ['strawberry', 'الفراولة'], chocolate: ['chocolate', 'الشوكولاتة'], orange: ['orange', 'البرتقال'] })[kind][lang === 'ar' ? 1 : 0],
      flavour: (kind) => ({ pistachio: ['Pistachio and cherry', 'فستق وكرز'], strawberry: ['Strawberry', 'فراولة'], chocolate: ['Chocolate', 'شوكولاتة'], orange: ['Orange', 'برتقال'] })[kind][lang === 'ar' ? 1 : 0],
      picture(kind, icing, age, lit) {
        const shape = age ? pick([` The candles make the number ${number(age)}.`, ` الشموع على شكل الرقم ${number(age)}.`]) : '';
        return pick([`A ${this.cake(kind)} cake with “${icing}” piped on the front.`, `كعكة ${this.cake(kind)}، مكتوب عليها «${icing}».`]) + shape
          + pick(lit ? [' The candles are burning.', ' الشموع مضاءة.'] : [' The candles are out.', ' الشموع مطفأة.']);
      },

      example: (x) => pick([`Example: ${date(x, { day: 'numeric', month: 'long', year: 'numeric' })}`, `مثال: ${date(x, { day: 'numeric', month: 'long', year: 'numeric' })}`]),

      born: (i) => pick([`Born on a ${weekday(i)}`, `البداية كانت يوم ${weekday(i)}`]),
      // weekday of the birth, birthdays so far, how many of them fell on it again, weekday of the first one to come
      again({ weekday: i, birthdays, same, next }) {
        if (!birthdays) return pick([`The first birthday will be a ${weekday(next)}.`, `أول عيد ميلاد سيكون يوم ${weekday(next)}.`]);
        const few = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][same] ?? number(same);
        return pick([`Each number is a birthday, above the day it fell on. ${few} ${same === 0 ? 'has been' : same === 1 ? 'was' : 'were'} on a ${weekday(i)} again${same ? '' : ' yet'}.`,
          `كل رقم هو عيد ميلاد، فوق اليوم الذي صادفه. ${same ? `صادف يوم ${weekday(i)} من جديد ${timesAr(same)}.` : `ولم يصادف يوم ${weekday(i)} من جديد حتى الآن.`}`]);
      },
      birth: () => pick(['born', 'الولادة']),

      lived: (n) => (n ? pick([`${number(n)} ${day(n)} so far`, `${daysAr(n)} حتى اليوم`]) : pick(['The very first day', 'اليوم الأول'])),
      sprinkles: (x) => pick([`One sprinkle for each day since ${date(x, { day: 'numeric', month: 'long', year: 'numeric' })}. The colour changes at every birthday, and each birthday is a cherry.`,
        `حبيبة سكر لكل يوم منذ ${date(x, { day: 'numeric', month: 'long', year: 'numeric' })}. يتغير اللون مع كل عيد ميلاد، وكل عيد ميلاد حبة كرز.`]),
      which({ n, date: x, age, birthday }) {
        if (!n) return pick([`The first day: ${date(x)}`, `اليوم الأول: ${date(x)}`]);
        const old = !age ? '' : birthday ? pick([`, birthday number ${number(age)}`, `، عيد الميلاد رقم ${number(age)}`]) : pick([`, aged ${number(age)}`, `، العمر ${yearsAr(age)}`]);
        return pick([`Day ${number(n)}: ${date(x)}`, `اليوم ${number(n)}: ${date(x)}`]) + old;
      },

      phase: (i) => [['New moon', 'محاق'], ['Waxing crescent', 'هلال متزايد'], ['First quarter', 'تربيع أول'], ['Waxing gibbous', 'أحدب متزايد'],
        ['Full moon', 'بدر'], ['Waning gibbous', 'أحدب متناقص'], ['Last quarter', 'تربيع أخير'], ['Waning crescent', 'هلال متناقص']][i][lang === 'ar' ? 1 : 0],
      lit: (x) => pick([`${percent(x)} of it was lit.`, `كان المضيء منه ${percent(x)}.`]),
      fullMoons: (n) => pick([n === 0 ? 'There has been no full moon since.' : n === 1 ? 'There has been one full moon since.' : `There have been ${number(n)} full moons since.`,
        n === 0 ? 'ولم يكتمل البدر بعد ذلك حتى الآن.' : `ومنذ ذلك المساء اكتمل البدر ${timesAr(n)}.`]),
      hijri: (x) => pick(['In the Hijri calendar it was ', 'والتاريخ الهجري ']) + format({ day: 'numeric', month: 'long', year: 'numeric' }, lang === 'ar' ? '-ca-islamic-umalqura' : '-u-ca-islamic-umalqura').format(utc(x)) + '.',

      inDays: (n) => pick([n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${number(n)} days`, n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : `بعد ${daysAr(n)}`]),
      milestone: ({ kind, n }, i) => pick({
        birthday: n ? [`Birthday number ${number(n)}`, `عيد الميلاد رقم ${number(n)}`] : ['The next birthday', 'عيد الميلاد القادم'],
        thousand: [`${number(n)} days old`, `اكتمال ${daysAr(n)}`],
        billion: [n === 1 ? 'One billion seconds old' : `${number(n)} billion seconds old`, `اكتمال ${n === 1 ? 'مليار' : n === 2 ? 'ملياري' : number(n) + ' مليارات'} ثانية`],
        weekday: kind === 'weekday' && [`Birthday number ${number(n)}, a ${weekday(i)} again`, `عيد الميلاد رقم ${number(n)}، يوم ${weekday(i)} من جديد`]
      }[kind]),
      leapDay: () => pick(['In years without 29 February, this page uses the 28th.', 'في السنوات التي لا يوجد فيها ٢٩ شباط، تعتمد هذه الصفحة يوم ٢٨.']),

      nextNote: (done) => pick(done ? ['Start the tune again', 'اللحن من البداية'] : ['Play the next note', 'عزف النغمة التالية']),
      wholeTune: (playing) => pick(playing ? ['Stop', 'إيقاف'] : ['Play the whole tune', 'عزف اللحن كاملاً']),

      problem: ({ kind, y, m, days }) => pick(kind === 'pickBoth' ? ['Choose both the day and the month.', 'التاريخ يحتاج إلى اليوم والشهر معاً.']
        : kind === 'tooLong' ? [`${month(m)}${y ? ' ' + y : ''} has only ${days} days.`, `${month(m)}${y ? ' ' + plain(y) : ''} فيه ${daysAr(days)} فقط.`]
        : kind === 'badYear' ? ['Write the year with four digits, from 1900.', 'السنة أربعة أرقام، ابتداءً من ١٩٠٠.']
        : ['This date has not come yet. Check the year.', 'هذا التاريخ لم يأتِ بعد. السنة تحتاج إلى مراجعة.']),

      share: () => pick(['Your birthday cake is here, with candles to blow out:', 'كعكة عيد ميلادك هنا، والشموع تنتظر النفخ:']),
      copied: () => pick(['Link copied. Paste it into a message.', 'تم نسخ الرابط، ويبقى لصقه في رسالة.']),
      copyFailed: () => pick(['The browser blocked copying. Select this link and copy it.', 'المتصفح منع النسخ. يمكن تحديد هذا الرابط ونسخه.']),
      broken: () => pick(['This link was cut short, so the card did not open. Ask for it to be sent again.', 'الرابط ناقص، لذلك لم تُفتح البطاقة. يمكن طلب إرساله من جديد.']),
      saving: () => pick(['Saving…', 'جارٍ الحفظ…']),
      saved: () => pick(['Saved. Everyone who opens this page now sees this card.', 'تم الحفظ. كل من يفتح هذه الصفحة يرى هذه البطاقة الآن.']),
      notSaved: (code) => pick(code === 'conflict' ? ['This page was changed somewhere else at the same time, so your card was not saved. Press save again.', 'تغيرت هذه الصفحة من مكان آخر في الوقت نفسه، فلم تُحفظ البطاقة. يمكن الحفظ من جديد.']
        : ['not_writer', 'not_granted', 'not_declared', 'consent_required'].includes(code) ? ['Only the owner of this page can save a card here.', 'حفظ البطاقة هنا متاح لصاحب الصفحة فقط.']
        : ['capability_disabled', 'capability_removed'].includes(code) ? ['A card cannot be saved while the page is public. If this is your page, stop sharing it, save the card, then share it again.', 'لا يمكن حفظ البطاقة ما دامت الصفحة عامة. لصاحب الصفحة: إيقاف المشاركة، ثم الحفظ، ثم المشاركة من جديد.']
        : ['The card was not saved. Try again in a minute.', 'لم تُحفظ البطاقة. يمكن المحاولة من جديد بعد دقيقة.'])
    };
  };
})();
