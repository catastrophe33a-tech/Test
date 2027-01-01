// The page: camera, tracker, touch and words. Three things keep it even on a phone:
// the camera shows in a plain <video> that no script draws, the hands are found on helper threads by the
// processor (so the graphics chip is free for the screen), and only small squares move above the video.
{
  const $ = id => document.getElementById(id), video = $('cam'), earth = $('earth'), rings = [...document.querySelectorAll('.ring')];
  const g = self.GlobeControl(), BOX = 512;
  let view = null, painted = '', size = 0, mode = 'start', stream = null, pair = null, W = 0, H = 0, unit = 1, last = 0;
  let sharp = 1, learned = 0, seenAt = 0, note = '', noteUntil = 0;

  /* ---------- the screen ---------- */
  function fit() {
    W = innerWidth; H = innerHeight;
    const vw = video.videoWidth, vh = video.videoHeight;
    unit = mode === 'camera' && vw ? vh * Math.max(W / vw, H / vh) : Math.min(W, H); // the camera's height as shown
    size = Math.round(Math.min(800, Math.max(480, Math.min(W, H) * Math.min(devicePixelRatio || 1, 2))) * sharp); painted = '';
  }
  function pose() { // the Earth on the first page and in touch mode
    const wide = W > H && H <= 480;
    if (mode === 'start') g.show(wide ? -W * 0.24 / unit : 0, wide ? 0 : -H * 0.2 / unit, wide ? 0.8 : Math.min(0.86, H * 0.5 / unit));
    if (mode === 'touch') g.show(0, 0, 0.8);
  }
  const put = (el, x, y, k) => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(4)})`; };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; count.screen++;
    if (mode === 'start') g.yaw += dt * 0.12;
    const t = performance.now(); g.step(t, dt);
    if (view) {
      earth.classList.toggle('on', g.visible);
      if (g.visible) {
        const key = g.yaw.toFixed(4) + ' ' + g.pitch.toFixed(4) + ' ' + (g.solo ? g.roll.toFixed(4) + ' ' + Math.floor(t / 60) : 'earth') + ' ' + size;
        if (key !== painted) { painted = key; view.draw(g, size, t / 1000); }
        const w = g.d * unit * view.SPAN; put(earth, W / 2 + g.x * unit - w / 2, H / 2 + g.y * unit - w / 2, w / BOX);
      }
    }
    rings.forEach((el, i) => {
      const p = mode === 'camera' && g.point(i, t), on = !!p && p.near; el.classList.toggle('on', on); if (!on) return; // closes with the fingers, gone when they are wide open
      el.classList.toggle('pinch', p.pinch); put(el, W / 2 + p.x * unit, H / 2 + p.y * unit, p.pinch ? 0.2 : Math.max(0.24, p.gap * unit / 100));
    });
    words(t);
  }

  /* ---------- words ---------- */
  const say = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  function words(t) {
    if (mode !== 'camera') return say($('hint'), mode === 'touch' ? (learned < 1 ? (g.solo ? 'اسحب حتى تدوّرها، وبإصبعين تكبّرها وتحركها' : 'اسحب حتى تدوّرها، وبإصبعين تكبّرها') : '') : '');
    if (t < noteUntil) return say($('hint'), note);
    const on = g.slots.filter(s => t - s.seen < 400), held = on.filter(s => s.pinch).length;
    if (on.length) seenAt = t;
    if (!g.solo) { if (g.holding) learned = Math.max(learned, 1); if (g.spinning) learned = 2; }
    if (g.solo) {
      if (g.one && Math.abs(g.one.sum) > 0.35) learned = Math.max(learned, 2); else if (g.one) learned = Math.max(learned, 1);
      if (g.holding) learned = 3;
      return say($('hint'), t - seenAt > 1500 ? 'ارفع إيدك گدام الكاميرا' : g.one && learned > 1 || g.holding ? '' : ['اقرص بالإبهام والسبابة حتى تمسك الشجرة وتحركها', 'لف إيدك وإنت قارص، تميل وياها', 'اقرص بالإيدين وبعّدهم حتى تكبر', ''][learned]);
    }
    say($('hint'), t - seenAt > 1500 ? 'ارفع إيديك گدام الكاميرا'
      : !g.visible ? (held < 2 ? 'اقرص بالإبهام والسبابة، بالإيدين سوا' : t - g.armed < 1500 ? 'هسه بعّدهم' : 'قرّب القرصتين من بعض')
      : g.holding || learned > 1 ? '' : 'اقرص بإيد، وارفع إصبعين بالثانية وحركهم حتى تدور');
  }
  function tell(s, ms) { note = s; noteUntil = performance.now() + ms; }
  function trouble(title, body, e) {
    $('copy').hidden = true; $('trouble').hidden = !title; $('keep').hidden = $('lead').hidden = !!title; if (!title) return;
    $('trouble').querySelector('b').textContent = title; $('trouble').querySelector('span').textContent = body;
    $('trouble').querySelector('small').textContent = e ? [e.name, e.message].filter(Boolean).join(': ').slice(0, 160) : '';
  }

  /* ---------- the hand tracker ---------- */
  const TOTAL = 9574032 + 7819105, goText = $('go').querySelector('span'), goBar = $('go').querySelector('i');
  let files = null;
  async function getFiles() {
    if (files) return files; let got = 0;
    // The two big files are not in git, so a copy served from GitHub gets them from their makers' own addresses.
    const read = async (url, far) => {
      let res = await fetch(url); if (!res.ok) res = await fetch(url = far); if (!res.ok) throw new Error(url + ' ' + res.status);
      const parts = [], from = res.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); n += value.length; got += value.length; const k = Math.min(1, got / TOTAL); goBar.style.transform = `scaleX(${k})`; goText.textContent = 'ينزّل متتبع الإيد ' + Math.round(k * 100) + '%'; }
      const all = new Uint8Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all;
    };
    const [wasm, model] = await Promise.all([
      read('tracker/vision_wasm_internal.wasm', 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_internal.wasm'),
      read('tracker/hand_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task')]);
    return files = { wasm, model };
  }
  // One tracker reads two hands one after the other, in twice the time. So there are two helpers at once, a hand each.
  async function startPair(use) {
    const two = { use, list: [] };
    try { two.list = await Promise.all([0, 1].map(i => startHelper(two, i, use))); return two; } catch (e) { shut(two); throw e; }
  }
  const shut = p => { if (p) { p.dead = true; p.list.forEach(h => h.w.terminate()); } };
  function startHelper(two, i, use) {
    return new Promise((ok, no) => {
      const w = new Worker('worker.js'), h = { w, i, busy: true, hand: null, raw: null, missed: 0, sought: 0 }, late = setTimeout(() => fail(new Error('helper timeout')), 40000);
      function fail(e) { clearTimeout(late); w.terminate(); no(e); if (pair === two) { stop(); trouble('تتبع الإيد وگف.', 'اضغط شغّل الكاميرا مرة ثانية.', e); } }
      w.onerror = e => fail(new Error(e.message || 'helper'));
      w.onmessage = ({ data }) => {
        if (data.ready) { clearTimeout(late); if (two.dead) return w.terminate(); h.busy = false; return ok(h); }
        if (data.error) return fail(new Error(data.error));
        h.busy = false; if (pair !== two || mode !== 'camera') return;
        const other = two.list[1 - i], a = video.videoWidth / video.videoHeight, t = performance.now();
        let mine = data.hand && data.hand.map(q => ({ x: (0.5 - q.x) * a, y: q.y - 0.5 }));
        if (mine && other.hand && g.same(mine, other.hand)) mine = null; // both on the same hand: this one looks elsewhere
        h.hand = mine; h.raw = mine && data.hand; if (mine) handAt = t;
        if (data.hand) { count.reads++; count.took.push(data.took); }
        g.readHand(i, mine, data.at);
        if (h.missed) look(h, h.missed); // a picture came meanwhile: read it now
      };
      w.postMessage({ files, use });
    });
  }
  // The whole camera picture goes to the helpers, 512 dots on its long side, even the part the screen cuts off,
  // so a hand near the edge is not lost.
  const LINES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17], [0, 9]];
  let small = null, ctx = null, handAt = 0, searchAt = 0;
  function look(h, at) {
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return;
    if (h.busy) { h.missed = at; return; }
    h.missed = 0; const other = pair.list[1 - h.i], t = performance.now();
    if (!h.hand && !other.hand) { // nobody there: one helper searches, and rests between looks to keep the phone cool
      if (h.i || (t - handAt > 2000 && t - searchAt < 110)) return; searchAt = t;
    } else if (!h.hand) { if (t - h.sought < 90) return; h.sought = t; } // looking for a second hand: ten times a second is enough
    const k = Math.min(1, 512 / Math.max(vw, vh)), w = Math.round(vw * k), H2 = Math.round(vh * k);
    if (!small || small.width !== w || small.height !== H2) { small = new OffscreenCanvas(w, H2); ctx = small.getContext('2d', { alpha: false }); }
    ctx.drawImage(video, 0, 0, w, H2);
    if (!h.hand && other.raw) { // searching: paint over the hand that the other helper has
      const p = other.raw, X = i => p[i].x * w, Y = i => p[i].y * H2, palm = Math.hypot(X(0) - X(9), Y(0) - Y(9), 8);
      ctx.strokeStyle = '#777'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = palm * 0.42; ctx.beginPath();
      for (const l of LINES) l.forEach((i, n) => n ? ctx.lineTo(X(i), Y(i)) : ctx.moveTo(X(i), Y(i))); ctx.stroke();
    }
    const picture = small.transferToImageBitmap(); h.busy = true; h.w.postMessage({ picture, at }, [picture]);
  }
  const lookAll = at => { if (pair) pair.list.forEach(h => look(h, at)); };
  function onPicture(now, info) {
    if (mode !== 'camera') return; video.requestVideoFrameCallback(onPicture);
    count.cam = info.presentedFrames;
    const t = performance.now(); lookAll(info.captureTime && t - info.captureTime < 200 && info.captureTime < t ? info.captureTime : t);
  }

  /* ---------- start and stop ---------- */
  // Three different doors can be shut: the app that shows the page, Android, or the browser. Name the one that is.
  const LINK = /github\.io$/.test(location.hostname) ? location.href : 'https://claude.ai/artifact/21USF7UFkz1P7jrWkr73U7';
  function refused(e) {
    const rules = document.permissionsPolicy || document.featurePolicy, handed = rules ? rules.allowsFeature('camera') : true, phone = /Android/.test(navigator.userAgent);
    if (/; wv\)/.test(navigator.userAgent)) trouble('إنت داخل تطبيق، والكاميرا ما تشتغل بيه.', 'اضغط «انسخ الرابط»، افتح متصفح Chrome، والصق الرابط فوگ بمكان العنوان.', e);
    else if (/system/i.test(e.message)) trouble('التلفون مانع الكاميرا عن Chrome.', 'افتح إعدادات التلفون، وبعدها التطبيقات، Chrome، الأذونات، الكاميرا، واختار السماح.', e);
    else if (!handed) trouble('claude.ai ما انطى الكاميرا للصفحة.', 'حدّث الصفحة، اضغط شغّل الكاميرا، ومن يسألك Claude اختار السماح. إذا ما سألك، انسخ الرابط والصقه بمتصفح Chrome.', e);
    else trouble('Chrome مانع الكاميرا عن هالموقع.', (phone ? 'اضغط العلامة اللي على يسار العنوان فوگ، وبعدها Permissions، وشغّل Camera' : 'اضغط العلامة يم العنوان فوگ، وشغّل Camera') + '، وحدّث الصفحة.', e);
    $('copy').hidden = false;
  }
  $('copy').onclick = () => navigator.clipboard.writeText(LINK).then(() => say($('copy'), 'انّسخ، الصقه بمتصفح Chrome'), () => say($('copy'), LINK));
  const camera = rate => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: rate } });
  async function start() {
    trouble(''); $('go').disabled = true; goText.textContent = 'اسمح للكاميرا…'; remember('1');
    try {
      if (!navigator.mediaDevices) throw new DOMException('no camera here', 'NotAllowedError');
      // In weak light a phone slows its camera down to brighten the picture. Asking for 24 at least avoids that where it can.
      try { stream = await camera({ ideal: 30, min: 24 }); } catch (e) { if (e.name !== 'OverconstrainedError') throw e; stream = await camera({ ideal: 30 }); }
    } catch (e) {
      ready();
      if (e.name === 'NotFoundError') return trouble('ماكو كاميرا.', 'جرّبها من تلفونك، أو باللمس.', e);
      if (e.name === 'NotReadableError' || e.name === 'AbortError') return trouble('الكاميرا مشغولة.', 'سدّ البرنامج اللي ماسكها وجرّب مرة ثانية.', e);
      return refused(e);
    }
    remember(''); const mine = stream;
    try {
      video.srcObject = stream; await video.play(); await getFiles();
      goText.textContent = 'يجهّز…'; if (!pair) pair = await startPair('CPU');
    } catch (e) { stop(); return trouble('متتبع الإيد ما اشتغل.', 'شوف الإنترنت وجرّب مرة ثانية.', e); }
    if (stream !== mine) return;
    mine.getVideoTracks()[0].onended = () => { if (stream === mine) { stop(); trouble('الكاميرا انطفت.', 'اضغط الزر حتى ترجع.'); } };
    open('camera'); g.reset(); fit(); learned = 0; handAt = seenAt = performance.now(); pressed();
    if (H > W) tell('دوّر التلفون بالعرض، أوسع لإيديك', 3500);
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(onPicture);
    else (function each() { if (mode !== 'camera') return; count.cam++; lookAll(performance.now()); setTimeout(each, 33); })();
    if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  }
  function open(m) {
    mode = m; document.body.classList.toggle('live', m === 'camera');
    $('start').hidden = m !== 'start'; $('tools').hidden = m === 'start'; $('meter').hidden = m !== 'camera'; $('stop').textContent = m === 'camera' ? 'إطفاء' : 'رجوع';
    if (m !== 'camera') { $('speed').hidden = true; $('meter').setAttribute('aria-pressed', false); }
  }
  function ready() { $('go').disabled = false; goText.textContent = 'شغّل الكاميرا'; goBar.style.transform = 'scaleX(0)'; }
  function stop() {
    if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
    if (pair && pair.list.some(h => h.busy)) { shut(pair); pair = null; } else if (pair) pair.list.forEach(h => { h.hand = h.raw = null; h.missed = 0; });
    open('start'); g.reset(); fit(); pose(); ready();
  }
  // The first permission may reload the page, so say what to press next.
  function remember(v) { try { v ? sessionStorage.setItem('asked', v) : sessionStorage.removeItem('asked'); } catch (e) {} }
  try { if (sessionStorage.getItem('asked')) { $('lead').textContent = 'سمحت للكاميرا؟ اضغط الزر مرة ثانية وتشتغل.'; remember(''); } } catch (e) {}
  $('go').onclick = start; $('stop').onclick = stop;
  $('try').onclick = () => { trouble(''); g.reset(); open('touch'); learned = 0; fit(); pose(); };
  $('again').onclick = () => { g.reset(); learned = 0; if (mode === 'touch') pose(); };

  /* ---------- the Earth or the tree ---------- */
  function choose(shape) {
    g.solo = shape === 'tree'; g.reset(); learned = 0; if (mode !== 'camera') { fit(); pose(); }
    $('name').textContent = g.solo ? 'شجرة الكرسمس' : 'الأرض بإيدك'; $('swap').textContent = g.solo ? 'الأرض' : 'شجرة';
    document.querySelectorAll('#pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === shape));
    try { localStorage.setItem('shape', shape); } catch (e) {}
  }
  document.querySelectorAll('#pick button').forEach(b => { b.onclick = () => choose(b.dataset.shape); });
  $('swap').onclick = () => choose(g.solo ? 'earth' : 'tree');

  /* ---------- speed ---------- */
  const count = { screen: 0, cam: 0, reads: 0, took: [] }; let was = { t: performance.now(), screen: 0, cam: 0, reads: 0 }, dim = 0;
  setInterval(() => {
    const t = performance.now(), s = (t - was.t) / 1000, per = k => Math.max(0, Math.round((count[k] - was[k]) / s)), cam = per('cam');
    const mid = count.took.sort((a, b) => a - b)[count.took.length >> 1];
    if (mode === 'camera') {
      say($('sScreen'), String(per('screen'))); say($('sCam'), String(cam)); say($('sReads'), String(Math.round(per('reads') / Math.max(1, pair ? pair.list.filter(h => h.hand).length : 1)))); say($('sTook'), mid ? Math.round(mid) + ' ms' : '–');
      dim = cam && cam < 19 && document.visibilityState === 'visible' ? dim + 1 : 0; if (dim === 3) tell('الكاميرا بطيئة، زيد الضوء بالغرفة', 4000);
    }
    // Drawn softer where the graphics chip cannot keep up with the turning.
    if (g.visible && g.spin && s < 1.6 && per('screen') < 42 && sharp > 0.5 && document.visibilityState === 'visible') { sharp *= 0.75; fit(); }
    count.took = []; was = { t, screen: count.screen, cam: count.cam, reads: count.reads };
  }, 1000);
  const pressed = () => { for (const k of ['CPU', 'GPU']) $(k).setAttribute('aria-pressed', !!pair && pair.use === k); };
  $('meter').onclick = () => { $('speed').hidden = !$('speed').hidden; $('meter').setAttribute('aria-pressed', !$('speed').hidden); };
  for (const k of ['CPU', 'GPU']) $(k).onclick = async () => { // the new helpers get ready while the old ones work on
    if (!pair || pair.use === k || $(k).disabled) return; $('CPU').disabled = $('GPU').disabled = true; tell('يبدّل…', 20000);
    try { const next = await startPair(k), old = pair; if (mode === 'camera') { pair = next; shut(old); } else shut(next); noteUntil = 0; }
    catch (e) { console.warn(e); tell('ما اشتغل على هذا التلفون', 3000); }
    $('CPU').disabled = $('GPU').disabled = false; pressed();
  };

  /* ---------- fingers on the glass ---------- */
  const down = new Map(); let speed = 0, movedAt = 0; const pad = $('touch');
  pad.onpointerdown = e => { if (mode === 'start') return; pad.setPointerCapture(e.pointerId); down.set(e.pointerId, e); g.spin = speed = 0; };
  pad.onpointermove = e => {
    const old = down.get(e.pointerId); if (!old || !g.visible) return; const dt = Math.max(1, e.timeStamp - old.timeStamp);
    if (down.size === 1) { const dx = (e.clientX - old.clientX) / unit; g.drag(dx, (e.clientY - old.clientY) / unit); speed += (dx / dt * 1000 - speed) * 0.4; movedAt = e.timeStamp; }
    else { const other = [...down.values()].find(o => o.pointerId !== e.pointerId), d = o => Math.hypot(o.clientX - other.clientX, o.clientY - other.clientY); g.size(g.d * d(e) / Math.max(20, d(old))); g.x += (e.clientX - old.clientX) / 2 / unit; g.y += (e.clientY - old.clientY) / 2 / unit; speed = 0; }
    down.set(e.pointerId, e); if (mode === 'touch') learned = 1;
  };
  pad.onpointerup = pad.onpointercancel = e => { if (down.delete(e.pointerId) && !down.size && g.visible && e.timeStamp - movedAt < 80) g.fling(speed); };
  pad.addEventListener('wheel', e => { if (g.visible && mode !== 'start') g.size(g.d * Math.exp(-e.deltaY / 600)); }, { passive: true });

  addEventListener('resize', () => { fit(); pose(); }); video.addEventListener('resize', fit);
  fit(); pose(); let first = 'earth'; try { first = localStorage.getItem('shape') || first; } catch (e) {}
  choose(/^#(tree|cube)$/.test(location.hash) || first !== 'earth' ? 'tree' : 'earth'); requestAnimationFrame(frame);
  const born = () => { const v = self.GlobeView(earth); return v.load().then(() => { painted = ''; view = v; }); };
  try { born().catch(e => trouble('صورة الأرض ما نزلت.', 'حدّث الصفحة.', e)); } catch (e) { trouble('الرسم الثلاثي ما اشتغل.', 'حدّث متصفح Chrome وجرّب مرة ثانية.', e); }
  earth.addEventListener('webglcontextlost', e => { e.preventDefault(); view = null; earth.classList.remove('on'); });
  earth.addEventListener('webglcontextrestored', () => born().catch(console.warn));
}
