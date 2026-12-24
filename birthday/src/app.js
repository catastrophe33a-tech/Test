// Joins everything: the card, its words, the cake, the sound and the form.
(() => {
  const $ = (id) => document.getElementById(id), root = document.documentElement;
  const hosted = !!window.claude;                                              // opened as a Claude artifact, where the card is a file beside the page
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const today = Days.today(), SAMPLE = { y: 2000, m: 1, d: 1 };
  const arabic = (s) => /\p{Script=Arabic}/u.test(s), latin = (s) => /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]*$/u.test(s);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  let card = Card.clean({ lang: navigator.language?.startsWith('ar') ? 'ar' : 'en' }, today), mine = false;    // mine: somebody filled in this card
  let words = Words(card.lang), scene = null, phase = 'night', place = 'opening';    // phase: night, dark (just blown out) or day

  const facts = () => (!mine ? SAMPLE : card.date?.y ? card.date : null);
  const birthday = () => mine && card.date && Days.celebrated(card.date, today);

  // ------------------------------------------------------------ words
  const ruler = document.createElement('canvas').getContext('2d');
  function title(el, text) {                                                   // style.css shrinks a title until its longest word fits
    const [start, name] = text.split(/ (?=\u2068)/);                           // the words before a name stay together where there is room
    el.replaceChildren(...(name ? [item(start, 'span'), ' ' + name] : [text])); const s = getComputedStyle(el); ruler.font = `${s.fontWeight} 100px ${s.fontFamily}`;
    el.style.setProperty('--wide', (Math.max(...text.split(' ').map((w) => ruler.measureText(w).width)) / 100).toFixed(2));
  }

  function item(text, tag = 'li', name = '') { const el = document.createElement(tag); el.textContent = text; if (name) el.className = name; return el; }

  function paint() {
    const { paint: colours } = scene?.picture ? Cakes.pistachio : Cakes[card.cake];
    for (const k in colours) root.style.setProperty('--' + k, colours[k]);
    document.querySelector('meta[name=theme-color]').content = phase === 'day' ? colours.wall : colours.night;
  }

  function showTitle() {
    const day = phase === 'day'; root.dataset.room = day ? 'day' : 'night'; paint();
    title($('wish'), day ? words.greeting(card.name) : words.wish(card.name));
    $('before').hidden = day; $('after').hidden = !day;
    if (scene) { $('hint').textContent = words.hold(); (scene.picture || $('scene')).setAttribute('aria-label', words.picture(card.cake, icing(), birthday()?.age, !day)); }
  }

  const icing = () => card.name || words.icing();
  function showCake() {
    const name = icing(), age = birthday()?.age, own = arabic(name) ? '"Aref Ruqaa"' : latin(name) ? '"Great Vibes"' : 'Cairo';
    scene?.show({ candles: age ? words.plain(age) : '', name, font: `${own}, "Aref Ruqaa", Cairo, sans-serif`, weight: latin(name) ? 400 : 700, colours: Cakes[card.cake] });
  }

  function render() {
    words = Words(card.lang);
    root.lang = card.lang; root.dir = card.lang === 'ar' ? 'rtl' : 'ltr';
    for (const el of document.querySelectorAll('[data-ar]')) { el.dataset.en ??= el.textContent; el.textContent = card.lang === 'ar' ? el.dataset.ar : el.dataset.en; }
    root.toggleAttribute('data-mine', mine);
    root.dataset.facts = !mine ? 'example' : !card.date ? 'none' : card.date.y ? 'full' : 'noyear';
    document.title = card.name ? words.greeting(card.name) : card.lang === 'ar' ? 'شموع عيد الميلاد' : 'Birthday candles';

    showTitle(); showCake();
    const other = card.lang === 'ar' ? 'en' : 'ar';
    $('language').textContent = other === 'ar' ? 'العربية' : 'English'; $('language').lang = other;
    $('sound').textContent = words.sound(Sound.muted);
    const b = birthday(); $('when').hidden = !b; if (b) $('when').textContent = words.when(card.name, b);

    const text = card.message || words.message(), box = $('text');
    $('for').textContent = words.forWhom(card.name);
    box.textContent = text; box.classList.toggle('long', text.length > 110); box.classList.toggle('arabic', arabic(text));
    $('signature').hidden = !card.from; $('signature').textContent = card.from; $('signature').classList.toggle('arabic', arabic(card.from));

    showFacts(); showTune(); showForm();
  }

  // ------------------------------------------------------------ facts about the birth date
  // Pictures that take a moment to draw wait until they are near the screen.
  const later = new Map(), near = new IntersectionObserver((list) => {
    for (const e of list) { const job = later.get(e.target); if (job) job.seen = e.isIntersecting; if (job?.seen && job.todo) { const todo = job.todo; job.todo = null; todo(); } }
  }, { rootMargin: '400px' });
  function whenNear(el, todo) { let job = later.get(el); if (!job) { later.set(el, job = {}); near.observe(el); } if (job.seen) todo(); else job.todo = todo; }

  let drawn = '';
  function showFacts() {
    const b = facts(), key = JSON.stringify([b, mine && card.date, card.lang, card.cake]); if (key === drawn) return; drawn = key;
    if (b) { showWeek(b); showField(b); showMoon(b); }
    const date = b || (mine && card.date); if (!date) return;
    $('dates').replaceChildren(...(date.y ? Days.milestones(date, today) : [{ kind: 'birthday', n: null, ...Days.next(date, today) }]).map((m) => {
      const li = document.createElement('li');
      li.append(item(words.inDays(m.days), 'strong'), item(words.milestone(m, Days.weekday(m.date)), 'span'), item(words.date(m.date), 'span')); return li;
    }));
    const leap = date.m === 2 && date.d === 29; $('leap').hidden = !leap; if (leap) $('leap').textContent = words.leapDay();
  }

  function showWeek(b) {
    const born = Days.weekday(b), list = Days.birthdays(b, today), first = card.lang === 'ar' ? 6 : 1;    // the week starts on Saturday in Arabic, on Monday in English
    const same = list.filter((x) => x.age && x.weekday === born).length;
    $('born').textContent = words.born(born);
    $('again').textContent = words.again({ weekday: born, birthdays: list.length - 1, same, next: Days.weekday(Days.next(b, today).date) });
    document.querySelector('.example span').textContent = words.example(b);
    let most = 0;
    $('weekdays').replaceChildren(...Array.from({ length: 7 }, (_, k) => {
      const w = (first + k) % 7, ages = list.filter((x) => x.weekday === w), li = document.createElement('li'), ol = document.createElement('ol');
      most = Math.max(most, ages.length); li.classList.toggle('same', w === born);
      const name = item('', 'b'), full = item(words.weekday(w), 'span', 'full'), short = item(words.weekday(w, 'short'), 'span', 'short'); short.setAttribute('aria-hidden', 'true');
      name.append(full, short); ol.append(...ages.map((x) => { const one = item(x.age ? words.number(x.age) : ''); if (!x.age) one.append(item(words.birth(), 'span')); return one; })); li.append(name, ol); return li;
    }));
    $('weekdays').style.setProperty('--most', most);
  }

  // One mark for each day lived, in rows from the day of birth. Birthdays are cherries.
  let field = null;
  function showField(b) {
    const n = Days.lived(b, today), list = Days.birthdays(b, today);
    $('lived').textContent = words.lived(n); $('sprinkles').textContent = words.sprinkles(b);
    $('day').max = n; if (!field || field.key !== JSON.stringify(b)) $('day').value = Math.round(n * 0.62);
    field = { key: JSON.stringify(b), b, n, list, days: new Map(list.map((x) => [x.day, x.age])) };
    whenNear($('field'), drawField); readDay();
  }

  function drawField() {
    const canvas = $('field'), { n, list } = field, wide = canvas.parentElement.clientWidth, px = Math.min(devicePixelRatio || 1, 2);
    const tall = Math.min(620, Math.max(400, wide * 0.4)), pitch = Math.min(24, Math.max(4.2, Math.sqrt(wide * tall / (n + 1)))), cols = Math.max(1, Math.floor(wide / pitch) - 2), step = wide / (cols + 2);
    const rows = Math.ceil((n + 1) / cols), high = Math.ceil(rows * step + step * 1.5);
    Object.assign(field, { cols, step, wide, high, px });
    canvas.width = wide * px; canvas.height = high * px; canvas.style.height = high + 'px';
    const still = field.still = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }), c = still.getContext('2d'); c.scale(px, px); c.lineCap = 'round';
    const { cherry, sprinkles: colours, paint: { sweet: ground } } = Cakes[card.cake];
    let year = 0;
    for (let i = 0; i <= n; i++) {
      while (year + 1 < list.length && list[year + 1].day <= i) year++;
      if (field.days.has(i)) continue;
      const [x, y] = where(i), r = Math.sin(i * 127.1) * 43758.5453, turn = (r - Math.floor(r)) * Math.PI, dx = Math.cos(turn) * step * .26, dy = Math.sin(turn) * step * .26;
      c.strokeStyle = colours[year % colours.length]; c.lineWidth = step * .42; c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke();
    }
    for (const { day } of list) { const [x, y] = where(day), r = Math.max(4.5, step * .72); dot(c, x, y, r + Math.max(1.5, step * .16), ground); dot(c, x, y, r, cherry); dot(c, x - r * .32, y - r * .34, r * .24, '#fff'); }
    drawDay();
  }
  const dot = (c, x, y, r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  function where(i) { const { cols, step, wide } = field, x = (i % cols + 1.5) * step; return [root.dir === 'rtl' ? wide - x : x, (Math.floor(i / cols) + .5) * step + step * .5]; }

  function drawDay() {
    if (!field?.still) return; const c = $('field').getContext('2d'), { px, step } = field, [x, y] = where(+$('day').value), r = Math.max(9, step * 1.15), style = getComputedStyle(root);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, $('field').width, $('field').height); c.drawImage(field.still, 0, 0); c.scale(px, px);
    for (const [colour, w] of [[style.getPropertyValue('--cream'), 7], [style.getPropertyValue('--ink'), 3]]) { c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
  }
  function readDay() {
    const n = +$('day').value, { b, days, list } = field, text = words.which({ n, date: Days.after(b, n), age: list.filter((x) => x.day <= n).length - 1, birthday: days.has(n) });
    $('which').textContent = text; $('day').setAttribute('aria-valuetext', text); drawDay();
  }

  function showMoon(b) {
    const m = Days.moon(b), canvas = $('moon'); $('phase').textContent = words.phase(m.phase); $('lit').textContent = words.lit(m.lit);
    $('moondate').textContent = words.date(b);
    canvas.setAttribute('aria-label', words.phase(m.phase)); $('fullmoons').textContent = words.fullMoons(Days.fullMoons(b, today));
    $('hijri').hidden = b.y < 1938; $('hijri').textContent = words.hijri(b);
    whenNear(canvas, () => { canvas.width = canvas.height = Math.min(900, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 1.6)) || 600); Moon.draw(canvas, m.turn, Cakes[card.cake].paint.night); });
  }

  $('day').addEventListener('input', readDay);
  $('field').addEventListener('pointermove', point); $('field').addEventListener('pointerdown', point);
  function point(e) {
    if (!field?.still) return; const box = $('field').getBoundingClientRect(), x = root.dir === 'rtl' ? box.right - e.clientX : e.clientX - box.left, { cols, step, n } = field;
    const i = Math.floor((e.clientY - box.top - step * .5) / step) * cols + Math.min(cols - 1, Math.max(0, Math.floor(x / step - 1))); if (i >= 0 && i <= n && i !== +$('day').value) { $('day').value = i; readDay(); }
  }
  let lastWide = 0; new ResizeObserver(() => { const w = $('field').parentElement.clientWidth; if (field && w && w !== lastWide) { lastWide = w; whenNear($('field'), drawField); } }).observe($('field').parentElement);

  // ------------------------------------------------------------ blowing out the candles
  const hooks = {
    flames(lit, all) {
      if (phase !== 'night') return; $('hint').textContent = words.progress(all - lit, all);
      if (!lit) { stopMic(); allOut(); } else if (!holding && !listening && !whole) blow(false);
    },
    lost() { useStill(); }
  };
  let holding = false, whole = false, listening = null, release = null;

  function blow(on, power = 1) { scene?.wind(on ? power : 0); Sound.blow(on && !listening); $('blow').classList.toggle('on', on && !listening); }
  function press() {
    if (!scene || phase !== 'night' || holding) return; Sound.wake(); holding = true;
    if (calm.matches) { phase = 'dark'; scene.set(false); allOut(); } else blow(true);
  }
  // A short tap keeps blowing until one candle is out, so it always does something (see hooks.flames).
  function letGo() { if (!holding) return; holding = false; if (phase === 'night' && tapped()) blow(false); release?.(); }
  let before = 0, since = 0; const tapped = () => scene.burning < before;

  async function allOut() {
    phase = 'dark'; blow(false); whole = false;
    await wait(calm.matches ? 0 : 900); if (phase !== 'dark') return;
    if (holding) await new Promise((done) => { release = done; });             // a key that is still down must not press what comes next
    const focused = document.activeElement === $('blow'); phase = 'day'; if (place === 'opening' && !calm.matches) { scene.dawn(); Sound.pop(); }
    showTitle(); if (focused) $('read').focus({ preventScroll: true }); if (!Sound.muted) Sound.tune(.25);
  }

  function relight(focus) {
    Sound.stop(); phase = 'night'; whole = false; if (place === 'opening') { if (calm.matches) scene?.set(true); else scene?.relight(); }
    showTitle(); if (focus) $('blow').focus({ preventScroll: true });
  }

  $('blow').addEventListener('pointerdown', (e) => { if (e.button) return; $('blow').setPointerCapture(e.pointerId); before = scene?.burning; since = e.timeStamp; press(); });
  $('blow').addEventListener('touchmove', (e) => { if (holding && e.cancelable && e.timeStamp - since > 200) e.preventDefault(); }, { passive: false });    // a finger that drifts goes on blowing, a quick swipe still scrolls
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('blow').addEventListener(type, letGo);
  $('blow').addEventListener('contextmenu', (e) => e.preventDefault());        // a long press on a phone
  $('blow').addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) { before = scene?.burning; press(); } });
  addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { if (holding) e.preventDefault(); letGo(); } });
  $('blow').addEventListener('blur', letGo);
  $('blow').addEventListener('click', (e) => { if (e.detail === 0 && !holding && phase === 'night') { whole = true; Sound.wake(); if (calm.matches) { press(); letGo(); } else blow(true); } });    // screen readers and voice control
  $('relight').addEventListener('click', () => relight(true));

  // -------- blowing into the microphone: steady, low noise that is much louder than the room
  $('mic').hidden = hosted || !navigator.mediaDevices?.getUserMedia;
  $('mic').addEventListener('click', async () => {
    if (listening) return quiet();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ctx = new (window.AudioContext || window.webkitAudioContext)(), ear = ctx.createAnalyser(); ear.fftSize = 1024; ear.smoothingTimeConstant = .5; ctx.createMediaStreamSource(stream).connect(ear);
      const bins = new Uint8Array(ear.frequencyBinCount), low = Math.ceil(500 / (ctx.sampleRate / ear.fftSize)); let room = 90;
      listening = { stream, ctx, timer: setInterval(() => {
        ear.getByteFrequencyData(bins); let level = 0; for (let i = 1; i <= low; i++) level += bins[i] / low;
        const over = level - Math.max(150, room + 45); if (over < 0) room += (level - room) * .04;
        if (scene && phase === 'night') blow(over > 0, Math.min(1.3, .55 + over / 60));
      }, 50) };
      ctx.resume(); $('hint').textContent = words.listening(); $('mic').setAttribute('aria-pressed', 'true');
    } catch { $('hint').textContent = words.micRefused(); }
  });
  function quiet() { if (listening) { stopMic(); blow(false); $('hint').textContent = words.hold(); } }
  function stopMic() { if (!listening) return; clearInterval(listening.timer); listening.stream.getTracks().forEach((t) => t.stop()); listening.ctx.close(); listening = null; $('mic').setAttribute('aria-pressed', 'false'); }

  // -------- turning the cake
  let drag = null;
  $('cake').addEventListener('pointermove', (e) => {
    if (drag) scene.turn(drag.turned + (e.clientX - drag.x) / innerWidth * 1.8);
    else if (e.pointerType === 'mouse' && scene && !calm.matches) scene.look(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  });
  $('scene').addEventListener('pointerdown', (e) => { if (!scene || e.button) return; drag = { x: e.clientX, turned: scene.turned }; $('scene').setPointerCapture(e.pointerId); });
  for (const type of ['pointerup', 'pointercancel']) $('scene').addEventListener(type, () => { drag = null; });

  // ------------------------------------------------------------ one cake, two places
  // The opening keeps it while any of the opening is on the screen. Otherwise it sits beside the form.
  const visible = { cake: true, make: false };
  new IntersectionObserver((list) => {
    for (const e of list) visible[e.target.id] = e.isIntersecting;
    if (!visible.cake) quiet();
    const next = visible.cake || !visible.make ? 'opening' : 'form'; if (next === place || !scene || (next === 'opening' && !visible.cake)) return; place = next;
    if (place === 'form') scene.mount($('preview'), $('plate'), false); else scene.mount($('cake'), $('stage'), phase === 'night');
  }).observe($('cake'));
  const watchForm = new IntersectionObserver((list) => {
    visible.make = list.at(-1).isIntersecting; if (visible.make && !visible.cake && place !== 'form' && scene) { place = 'form'; scene.mount($('preview'), $('plate'), false); }
  }, { rootMargin: '200px' }); watchForm.observe($('make'));

  // ------------------------------------------------------------ the tune
  let played = 0, playing = false;
  const candles = Sound.TUNE.map(([pitch]) => { const el = document.createElement('i'); el.style.setProperty('--tall', 30 + pitch / 12 * 52 + '%'); return el; });
  $('candles').append(...candles);
  function light(n) { played = n; candles.forEach((el, i) => el.classList.toggle('lit', i < n)); showTune(); }
  function showTune() { $('note').textContent = words.nextNote(played === candles.length); $('whole').textContent = words.wholeTune(playing); }
  function nextNote() { if (playing) stopTune(); if (played === candles.length) played = 0; Sound.note(played); light(played + 1); }
  function stopTune() { playing = false; Sound.stop(); showTune(); }
  $('note').addEventListener('click', nextNote); $('candles').addEventListener('click', nextNote);
  $('whole').addEventListener('click', () => { if (playing) return stopTune(); playing = true; light(0); Sound.tune(0, (i) => light(i + 1), () => { playing = false; showTune(); }); });

  $('sound').addEventListener('click', () => { Sound.mute(!Sound.muted); Sound.wake(); $('sound').textContent = words.sound(Sound.muted); });
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(type, () => { if (!Sound.muted) Sound.wake(); }, { passive: true, capture: true });

  // ------------------------------------------------------------ the form
  const field$ = { name: $('name'), message: $('body'), from: $('from'), d: $('d'), m: $('m'), y: $('y') };
  $('cakes').append(...Card.cakes.map((kind) => {
    const label = document.createElement('label'), { frosting, glaze, cherry, cream, plate } = Cakes[kind];
    label.innerHTML = `<input type="radio" name="cake" value="${kind}"><svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="34" rx="19" ry="4" fill="${plate}"/><path d="M5 17h30v16q-15 4-30 0z" fill="${frosting}"/>
      <path d="M4 16q16-5 32 0v7a2.500 2.500 0 0 1-5 0v-1a2 2 0 0 0-4 0v5a2.500 2.500 0 0 1-5 0v-5a2 2 0 0 0-4 0v2a2.500 2.500 0 0 1-5 0v-2a2 2 0 0 0-4 0v3a2.500 2.500 0 0 1-5 0z" fill="${glaze}"/><path d="M13 15q0-6 7-7 7 1 7 7-7 2-14 0z" fill="${cream}"/><circle cx="20" cy="7" r="4.500" fill="${cherry}"/></svg><span></span>`; return label;
  }));
  const radio = (name) => $('form').querySelector(`[name=${name}]:checked`)?.value;

  // Language changes the words in the form, never what was typed.
  let formLang = '';
  function showForm() {
    if (formLang !== card.lang) {
      formLang = card.lang;
      const fill = (select, list) => { const kept = select.value; select.replaceChildren(...list.map(([value, text]) => Object.assign(document.createElement('option'), { value, textContent: text }))); select.value = kept; };
      fill(field$.d, [['', '–'], ...Array.from({ length: 31 }, (_, i) => [i + 1, words.number(i + 1)])]);
      fill(field$.m, [['', '–'], ...Array.from({ length: 12 }, (_, i) => [i + 1, words.month(i + 1)])]);
      for (const el of $('cakes').children) el.lastChild.textContent = words.flavour(el.firstChild.value);
      $('status').textContent = ''; showProblem();
    }
    for (const [name, value] of [['cake', card.cake], ['lang', card.lang]]) $('form').querySelector(`[name=${name}][value=${value}]`).checked = true;
    if (!hosted) $('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(words.share() + '\n' + link());
  }
  function fillForm() {
    field$.name.value = card.name; field$.message.value = card.message; field$.from.value = card.from;
    field$.d.value = card.date?.d ?? ''; field$.m.value = card.date?.m ?? ''; field$.y.value = card.date?.y ? words.plain(card.date.y) : '';
  }

  let problem = null, told = false;                                            // told: the person has left the date, so mistakes may be shown
  function showProblem() {
    $('error').textContent = told && problem ? words.problem(problem) : '';
    for (const k of ['d', 'm', 'y']) { if (told && problem?.at.includes(k)) field$[k].setAttribute('aria-invalid', 'true'); else field$[k].removeAttribute('aria-invalid'); }
  }
  function readForm() {
    const read = Card.readDate(field$.d.value, field$.m.value, field$.y.value, today); problem = read.problem ?? null; if (!problem) told = false; showProblem();
    card = Card.clean({ name: field$.name.value, date: read.date, message: field$.message.value, from: field$.from.value, cake: radio('cake'), lang: radio('lang') }, today);
    mine = Card.filled(card);
    $('status').textContent = ''; $('link').hidden = $('notice').hidden = true; clash = false;
    if (!hosted) keepInAddress(); render();
  }
  // Nothing is sent while the date has a mistake in it.
  function ready() { if (!problem) return true; told = true; showProblem(); field$[problem.at[0]].focus(); return false; }

  const link = () => location.href.split('#')[0] + '#' + Card.encode(card);
  let saving = 0; const keepInAddress = () => { clearTimeout(saving); saving = setTimeout(() => { try { history.replaceState(null, '', link()); } catch { /* the browser limits how often */ } }, 250); };

  $('form').addEventListener('input', () => { edited = true; readForm(); }); $('form').addEventListener('submit', (e) => e.preventDefault());
  document.querySelector('.date').addEventListener('focusout', (e) => { if (!e.currentTarget.contains(e.relatedTarget)) { told = true; showProblem(); } });
  $('language').addEventListener('click', () => { $('form').querySelector(`[name=lang][value=${card.lang === 'ar' ? 'en' : 'ar'}]`).checked = switched = true; readForm(); });

  $('copy').addEventListener('click', async () => {
    if (!ready()) return; const url = link();
    try { await navigator.clipboard.writeText(url); $('status').textContent = words.copied(); }
    catch { $('status').textContent = words.copyFailed(); $('link').hidden = false; $('link').value = url; $('link').focus(); $('link').select(); }
  });
  $('whatsapp').addEventListener('click', (e) => { if (!ready()) e.preventDefault(); });

  // ------------------------------------------------------------ on claude.ai, the card is a file beside the page
  // A new version reloads the page for everybody who has it open. What somebody typed here comes back; everybody else gets the new card.
  let edited = false, switched = false, clash = false;                         // since the last save: typed something, changed the language, lost a save to another one
  const store = hosted ? window.claude.use('artifact').catch(() => null) : null;
  const saved = () => fetch('card.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const kept = () => ({ phase, clash, ...(switched && { lang: card.lang }), ...(edited && { card, date: [field$.d.value, field$.m.value, field$.y.value] }) });

  $('save').addEventListener('click', async () => {
    if (!ready()) return; const sent = JSON.stringify(card); $('status').textContent = words.saving();
    try {
      const page = await store; if (!page) throw { code: 'capability_disabled' };
      await page.publish({ 'card.json': sent }); if (sent === JSON.stringify(card)) edited = switched = false; $('status').textContent = words.saved();
    } catch (e) { clash = e?.code === 'conflict'; $('status').textContent = words.notSaved(e?.code); }
  });

  // Links inside the page move the page and leave the address alone, because the address holds the card.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a) return; e.preventDefault(); const to = $(a.hash.slice(1));
    if (to.id === 'cake') { if (!ready()) return; phase = 'night'; showTitle(); if (place === 'opening') scene?.set(true); }
    to.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); to.focus({ preventScroll: true });
  });

  // ------------------------------------------------------------ start
  function open(next) { card = Card.clean(next, today); mine = Card.filled(card); told = false; problem = null; if (phase !== 'night') relight(); render(); fillForm(); }
  function readAddress() {
    const text = location.hash.slice(1); if (!text || $(text)) return; const next = Card.decode(text, today);
    $('notice').hidden = !!next; if (next) open(next); else $('notice').textContent = words.broken();
  }

  function useStill() { scene = Scene.still($('stage'), hooks); $('scene').hidden = $('live').hidden = true; if (place === 'form') scene.mount($('preview'), $('plate'), false); else scene.set(phase === 'night'); ready3d(); }
  function ready3d() { $('blow').disabled = false; scene.calm(calm.matches); showTitle(); showCake(); }

  async function start(last) {                                                 // last: what this view kept from the version before (see kept)
    const next = last?.card || (hosted && await saved()); if (next) card = Card.clean(next, today); if (last?.lang) { card.lang = last.lang; switched = true; }
    mine = Card.filled(card); if (last?.phase === 'day') phase = 'day';
    $('send').hidden = hosted || location.protocol === 'file:'; $('keep').hidden = $('sharing').hidden = !hosted; $('travels').hidden = $('send').hidden; $('local').hidden = hosted || location.protocol !== 'file:';
    $('hint').textContent = words.lighting(); render(); fillForm();
    if (last?.date) { ['d', 'm', 'y'].forEach((k, i) => { field$[k].value = last.date[i]; }); edited = true; readForm(); }
    if (last?.clash) { clash = true; $('status').textContent = words.notSaved('conflict'); }
    if (!hosted) { readAddress(); addEventListener('hashchange', readAddress); }
    calm.addEventListener('change', () => scene?.calm(calm.matches));

    await Promise.all(['400 40px "Great Vibes"', '700 40px "Aref Ruqaa"', '800 40px Cairo'].map((f) => document.fonts.load(f, f.includes('Aref') ? 'عيد' : 'Ab').catch(() => {})));
    if (document.readyState === 'loading') await new Promise((done) => addEventListener('DOMContentLoaded', done, { once: true }));
    const made = await Scene.create($('scene'), $('stage'), hooks).catch(() => null);
    if (!made) return useStill(); scene = made; ready3d(); if (phase === 'day') scene.set(false);
  }
  const hot = window.claude?.hot; hot?.snapshot?.(kept);
  if (hot?.ready) hot.ready(start); else start(hot?.data);
})();
