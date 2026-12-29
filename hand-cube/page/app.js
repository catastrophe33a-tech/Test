// The page: opens the camera, loads the hand tracker, and runs the picture.
{
  const HC = window.HandCube, $ = id => document.getElementById(id);
  const PAGE_LINK = 'https://claude.ai/artifact/2yhX86k7XXoqbs9NmFaC2e'; // the page's own address, for the copy button
  const view = $('view'), video = $('cam'), ctx = view.getContext('2d');
  const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const paint = HC.createPainter(ctx, newCanvas);
  let cube = HC.createCube(), stream = null, tracker = null, live = false, open = false, last = 0, seenAt = 0, learned = 0;
  cube.y = 0.3; cube.spin = true; cube.nums = false;

  /* ---------- size of the picture ---------- */
  // Sharp where the device keeps up, and a little softer where it does not, so the movement stays even.
  let sharp = 1;
  function fit() {
    const w = innerWidth, h = innerHeight, k = Math.min(window.devicePixelRatio || 1, 2, 1280 / Math.max(w, h, 1)) * sharp;
    const W = Math.max(2, Math.round(w * Math.max(k, 0.5))), H = Math.max(2, Math.round(h * Math.max(k, 0.5)));
    if (view.width !== W || view.height !== H) { view.width = W; view.height = H; cube.show = null; cube.drawn = {}; }
  }
  let sum = 0, count = 0, before = 0, settled = false;
  function keepUp(ms) { // looks at 60 screen refreshes at a time
    if (!live || settled || ms > 200) return;
    sum += ms; if (++count < 60) return;
    const mean = sum / count; sum = count = 0;
    if (before && mean > before * 0.88) { sharp = Math.min(1, sharp / 0.75); settled = true; return fit(); } // softer did not help, so go back
    if (mean > 23 && sharp > 0.6) { before = mean; sharp *= 0.75; fit(); } else before = 0;
  }
  addEventListener('resize', fit); fit();

  /* ---------- the hand tracker ---------- */
  const FILES = { wasm: 'tracker/vision_wasm_internal.wasm', model: 'tracker/hand_landmarker.task' };
  const TOTAL = 9574032 + 7819105;
  let files = null;
  async function read(name, step) {
    if (window.EMBED) { // the one-file copy carries the files inside it
      const raw = await (await fetch('data:application/octet-stream;base64,' + window.EMBED[name])).blob();
      const bytes = new Uint8Array(await new Response(raw.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      step(bytes.length); return bytes;
    }
    const res = await fetch(FILES[name]); if (!res.ok) throw new Error(name + ' ' + res.status);
    if (!res.body) { const b = new Uint8Array(await res.arrayBuffer()); step(b.length); return b; }
    const parts = [], from = res.body.getReader(); let size = 0;
    for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); size += value.length; step(value.length); }
    const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
  }
  const addScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('loader')); document.head.append(s); });
  async function getFiles(onStep) {
    if (files) return files;
    let got = 0; const step = n => { got += n; onStep(Math.min(1, got / TOTAL)); };
    const [wasm, model] = await Promise.all([read('wasm', step), read('model', step)]);
    return files = { wasm, model };
  }
  let chipFiles = null; // for the WebGPU reader: 4 MB more, fetched only when it gets its turn
  async function getChip() {
    const get = async f => { const r = await fetch('tracker/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
    return chipFiles = chipFiles || await Promise.all([get('chip-hand.json').then(r => r.json()), get('chip-hand.bin').then(r => r.arrayBuffer()), get('chip-shaders.txt').then(r => r.text())]).then(([graph, w, shaders]) => ({ graph, weights: new Uint8Array(w), shaders }));
  }
  // The tracker works on a helper thread, so finding the hand never holds up the picture.
  // Both kinds answer the same way: look(small canvas, time) -> hands, or nothing yet.
  async function onHelper(only) {
    const send = /^WEB/.test(only || '') ? { ...files, chip: await getChip() } : files;
    return new Promise((ok, no) => {
      const w = window.EMBED_WORKER ? new Worker(URL.createObjectURL(new Blob([document.getElementById('helper').textContent], { type: 'text/javascript' }))) : new Worker('worker.js');
      const t = { helper: true, busy: false, kind: '', onHands: null, onError: null, took: 0,
        look(small, at) { t.busy = true; const picture = small.transferToImageBitmap(); w.postMessage({ picture, at }, [picture]); },
        close() { w.terminate(); } };
      const late = setTimeout(() => { w.terminate(); no(new Error('helper timeout')); }, 25000);
      w.onerror = e => { clearTimeout(late); w.terminate(); no(new Error(e.message || 'helper')); if (t.onError) t.onError(new Error(e.message || 'helper')); };
      w.onmessage = ({ data }) => {
        if (data.ready) { clearTimeout(late); t.kind = data.kind; t.ms = data.ms; return ok(t); }
        t.busy = false;
        if (data.error) { clearTimeout(late); w.terminate(); no(new Error(data.error)); if (t.onError) t.onError(new Error(data.error)); return; }
        t.took = data.took; t.kind = data.kind; pulse.answer(data.took); if (t.onHands) t.onHands(data.res, data.at);
      };
      w.postMessage({ files: send, only });
    });
  }
  async function onPage() {
    if (!window.HandLook) for (const f of ['tracker/vision_wasm_internal.js', 'tracker/vision_bundle.js', 'track.js']) await addScript(f);
    const eyes = window.HandLook(files, () => newCanvas(1, 1)); await eyes.start();
    const t = { helper: false, busy: false, kind: '', onHands: null, async look(small, at) { t.busy = true; const a = performance.now(); let res; try { res = await eyes.look(small, at); } catch (e) { return lost(e); } t.busy = false; pulse.answer(performance.now() - a); t.kind = eyes.kind; t.onHands(res, at); }, close() {} };
    return t;
  }
  // Which reader suited this device last time, so the next visit starts with it.
  const liked = { get() { try { const v = localStorage.getItem('reader2'); return /^(WEB-)?[CG]PU$/.test(v) ? v : ''; } catch (e) { return ''; } }, set(v) { try { localStorage.setItem('reader2', v); } catch (e) {} } };
  async function startTracker() {
    let t = null;
    if (window.Worker && window.OffscreenCanvas && OffscreenCanvas.prototype.transferToImageBitmap && !startTracker.noHelper) try { t = await onHelper(liked.get()).catch(e => { if (!liked.get()) throw e; return onHelper(); }); } catch (e) { console.warn(e); }
    use(t || await onPage());
  }
  // The other reader gets ready on its own thread while the first one goes on working.
  // now: how long the present one takes; the new one is not used when it is no quicker than that.
  async function swapTracker(kind, now) {
    if (!tracker || !tracker.helper) return;
    const old = tracker, t = await onHelper(kind); if (tracker !== old) return t.close();
    if (now && !(t.ms < now * 0.9)) { t.close(); return false; }
    use(t); old.close();
  }
  function use(t) {
    t.onHands = (res, at) => {
      if (!live || tracker !== t) return;
      if (waiting) { const seen = waiting; waiting = 0; lookAt(seen); } // a picture came while it was busy: read it now
      try { HC.updateHands(cube, res, view.width, view.height, at); } catch (e) { return lost(e); }
      if (cube.hands.length) seenAt = performance.now();
    };
    // If the helper stops half way, carry on without it.
    t.onError = e => { if (tracker !== t) return; console.warn(e); tracker = null; startTracker.noHelper = true; startTracker().catch(lost); };
    tracker = t;
  }
  function lost(e) { stopAll(); trouble('تتبع الإيد وگف', 'حدّث الصفحة وجرّب مرة ثانية.', e); }

  /* ---------- the running picture ---------- */
  // The camera shows in its own video element, drawn by the browser itself at the camera's full speed.
  // Only a small mirrored copy goes to the tracker: the part that is on the screen, 360 dots across its short side.
  const pulse = Smooth.createPulse(), onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent), dot = newCanvas(16, 9), dotCtx = dot.getContext('2d', { willReadFrequently: true });
  let light = null, pick = null, base = 0, beatOf = null, ratesOn = false;
  function brightness() { // of the whole camera picture, 0 to 255
    dotCtx.drawImage(video, 0, 0, 16, 9); const d = dotCtx.getImageData(0, 0, 16, 9).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return s / (d.length / 4);
  }
  // Once a second, from the moment the camera opens: count, then see to the light and to the reader.
  async function beat() {
    const mine = stream; if (!mine || beatOf === mine) return; beatOf = mine;
    pulse.take(performance.now());
    while (stream === mine) {
      await new Promise(r => setTimeout(r, 1000)); if (stream !== mine) return;
      const r = pulse.take(performance.now()); if (document.hidden) continue;
      if (video.videoWidth && r.camera) await light.check(r.camera, brightness());
      if (light.touched) base = 0; // the light changed the rate, so it says nothing about the reader
      else if (!live) base = Math.max(base, r.camera); // no reader is running yet
      if (!live) continue;
      if (tracker && tracker.helper) { r.kind = tracker.kind.split(' ')[0]; r.hand = cube.hands.length > 0; r.base = base; pick.check(r).then(() => { if (pick.best) liked.set(pick.best); }); }
      if (ratesOn && live) {
        const n = v => HC.ar(Math.round(v)), s = mine.getVideoTracks()[0].getSettings();
        text($('rates'), 'الكاميرا ' + n(r.camera) + ' صورة بالثانية (' + n(s.width || 0) + '×' + n(s.height || 0) + ')\nالشاشة ' + n(r.screen) + ' بالثانية\nقراءة الإيد ' + n(r.took) + ' ملي ثانية، ' + (!tracker ? '' : tracker.kind[0] === 'W' ? 'بـWebGPU' : tracker.kind[0] === 'G' ? 'بكرت الشاشة' : 'بالمعالج') + (light.on ? '\nالضوء ضعيف: ثبّتت سرعة الكاميرا' : ''));
      }
    }
  }
  let small = null, sctx = null, lastVideo = -1, waiting = 0; // waiting: when the picture came that nobody has read yet
  function lookAt(now) {
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !tracker) return;
    if (tracker.busy) { waiting = now; return; }
    waiting = 0;
    const W = view.width, H = view.height, s = Math.min(1, 360 / Math.min(W, H)), w = Math.round(W * s), h = Math.round(H * s);
    if (!small || small.width !== w || small.height !== h || !!small.transferToImageBitmap !== tracker.helper) {
      small = tracker.helper ? new OffscreenCanvas(w, h) : newCanvas(w, h); sctx = small.getContext('2d', { alpha: false });
    }
    const k = Math.max(w / vw, h / vh);
    sctx.setTransform(-1, 0, 0, 1, w, 0);
    sctx.drawImage(video, (w - vw * k) / 2, (h - vh * k) / 2, vw * k, vh * k);
    try { tracker.look(small, now); } catch (e) { lost(e); }
  }
  // Ask for a reading as soon as the camera has a new picture.
  const byFrame = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
  function onCameraFrame(now, frame) {
    if (!stream) return;
    video.requestVideoFrameCallback(onCameraFrame); pulse.camera(now, frame.presentedFrames); if (live) lookAt(performance.now());
  }
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(), gap = now - last, dt = Math.min(0.1, gap / 1000 || 0.016); last = now; pulse.screen(now);
    if (live && !byFrame && video.readyState >= 2 && video.currentTime !== lastVideo) { lastVideo = video.currentTime; lookAt(now); }
    keepUp(gap);
    HC.tick(cube, dt, now, view.width, view.height);
    paint(cube, open, view.width, view.height);
    if (open) { showBar(); showHint(now); }
  }

  /* ---------- words on the screen ---------- */
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function cell(id, value, part) { const el = $(id); text(el.querySelector('output'), value); el.style.setProperty('--v', Math.round(HC.clamp(part, 0, 1) * 100) + '%'); }
  function showBar() {
    const e = HC.euler(cube.q);
    cell('bSize', HC.ar((HC.BASE_MM * cube.size).toFixed(0)) + ' ملم', (cube.size - 0.4) / 2.1);
    cell('bNear', HC.ar(Math.round(cube.zoom * 100)) + '٪', (cube.zoom - 0.45) / 1.95);
    cell('bRound', HC.ar(Math.round(cube.round * 100)) + '٪', cube.round);
    const deep = CubeShape.resolve(cube.round, cube.depth), f = cube.face || HC.frontFace(cube), out = CubeShape.isThrough(deep, f);
    cell('bDeep', out ? 'نافذ' : HC.ar(HC.toMm(cube, deep[f]).toFixed(0)) + ' ملم', out ? 1 : deep[f] / 2);
    cell('bTurn', '\u2066' + HC.ar(e[1]) + '°\u2069', (e[1] + 90) / 180);
  }
  function hint(t, big) { const h = $('hint'); h.hidden = !t; text(h, t); h.classList.toggle('big', !!big); }
  function showHint(now) {
    const m = cube.mode, faceTool = cube.tool === 'face';
    if (now < noteUntil) return hint(note);
    if (!live) return hint(cube.frozen ? 'مجمّد، ما يتحرك هسه' : faceTool ? 'اسحب وجه باتجاه السهم حتى يدخل لجوه' : 'اسحب حتى تلفه، ودوس على وجه حتى تختاره');
    if (!tracker) return;
    if (m === 'face') { const d = CubeShape.resolve(cube.round, cube.depth); learned = 2; return hint('وجه ' + HC.ar(cube.face) + '، ' + (CubeShape.isThrough(d, cube.face) ? 'صار نافذ' : HC.ar(HC.toMm(cube, d[cube.face]).toFixed(0)) + ' ملم لجوه')); }
    if (m === 'move') learned = Math.max(learned, 1);
    if (m === 'round') return hint('الحواف ' + HC.ar(Math.round(cube.round * 100)) + '٪', learned = 2);
    if (m === 'size') { learned = 3; return hint(HC.ar((HC.BASE_MM * cube.size).toFixed(0)) + ' ملم', true); }
    if (cube.frozen) return hint('مجمّد، ما يتحرك هسه');
    if (now - seenAt > 1500) return hint('ما أشوف إيدك، ارفعها گدام الكاميرا');
    if (m === 'move') return hint(learned < 2 ? 'حرّك إيدك ولفها، وافتح أصابعك تعوفه' : '');
    if (faceTool && learned < 2) return hint('اقرص باليسرى فوگ وجه، واسحب باتجاه السهم أو قرّب إيدك للكاميرا');
    hint(['اقرص بالإبهام والسبابة بإيدك اليمنى حتى تمسكه', 'اقرص باليسرى وارفعها حتى تدوّر الحواف', 'اقرص بالإيدين وبعّدهم حتى تكبّره', ''][learned]);
  }
  let note = '', noteUntil = 0;
  function tell(t, ms) { note = t; noteUntil = performance.now() + (ms || 1800); }
  function trouble(title, body, err, link) {
    const t = $('trouble'); t.hidden = !title; $('lead').hidden = $('keep').hidden = !!title; if (!title) return;
    t.querySelector('b').textContent = title; t.querySelector('p').textContent = body;
    t.querySelector('small').textContent = err ? [err.name, err.message].filter(Boolean).join(': ').slice(0, 160) : '';
    $('copy').hidden = !(link && PAGE_LINK);
  }
  $('copy').onclick = () => navigator.clipboard.writeText(PAGE_LINK).then(() => { $('copy').textContent = 'انّسخ، الصقه بمتصفح Chrome'; }, () => { $('copy').textContent = PAGE_LINK; });

  /* ---------- start and stop ---------- */
  const goText = $('go').querySelector('span'), goBar = $('go').querySelector('i');
  // After the first permission the page may reload by itself, so say what to press next.
  const memo = { set(v) { try { v ? sessionStorage.setItem('asked', v) : sessionStorage.removeItem('asked'); } catch (e) {} }, get() { try { return sessionStorage.getItem('asked'); } catch (e) { return null; } } };
  if (memo.get()) { $('lead').textContent = memo.get() === 'mic' ? 'انطيت السماح للمايك؟ ارجع للمكعب واضغط الصوت مرة ثانية. شغلك محفوظ.' : 'انطيت السماح للكاميرا؟ اضغط الزر مرة ثانية وتشتغل.'; memo.set(''); }

  function cameraTrouble(e) {
    const n = e && e.name;
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return trouble('ماكو كاميرا', 'ما لگيت كاميرا بهذا الجهاز. جرّب من تلفونك أو وصّل كاميرا، أو جرّبه بدون كاميرا.', e);
    if (n === 'NotReadableError' || n === 'AbortError') return trouble('الكاميرا مشغولة', 'برنامج ثاني ماسك الكاميرا. سدّه وجرّب مرة ثانية.', e);
    trouble('الكاميرا ما انفتحت', 'إذا فاتح الصفحة من داخل تطبيق Claude، الكاميرا ما تشتغل بيه: افتح رابطها بمتصفح Chrome، أو جرّبه هنا بدون كاميرا. وإذا إنت بالمتصفح، اضغط العلامة يم عنوان الصفحة، واسمح للكاميرا، وحدّث الصفحة.', e, true);
  }
  // What was built stays if the page reloads, as it does after the first permission.
  const SAVED = ['size', 'round', 'depth', 'nums', 'tool', 'swap'];
  let savedText = '';
  function save() { if (!open) return; const t = JSON.stringify(Object.fromEntries(SAVED.map(k => [k, cube[k]]))); if (t !== savedText) try { sessionStorage.setItem('cube', savedText = t); } catch (e) {} }
  setInterval(save, 700);
  function saved() { try { const o = JSON.parse(sessionStorage.getItem('cube')) || {}; return Array.isArray(o.depth) && o.depth.length === 7 ? o : {}; } catch (e) { return {}; } }
  function show() { // the cube with its tools, with or without the camera
    cube = Object.assign(HC.createCube(), saved()); learned = 0; open = true;
    $('start').hidden = true; $('panel').hidden = false; $('swap').hidden = $('speed').hidden = !live; $('rates').hidden = !(live && ratesOn); $('stop').textContent = live ? 'إطفاء' : 'رجوع'; press();
  }
  async function start() {
    trouble(''); $('go').disabled = true; goText.textContent = 'اسمح للكاميرا…'; memo.set('1');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no camera here'), { name: 'NotAllowedError' });
      const want = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, open = frameRate => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...want, frameRate } });
      // A phone gets 30, which its camera and its graphics chip can keep even; a computer 60 where it has it.
      try { stream = await (onPhone ? open({ ideal: 30 }) : open({ ideal: 60, min: 24 })); } catch (e) { if (e.name !== 'OverconstrainedError') throw e; stream = await open({ ideal: 60 }); }
    } catch (e) { reset(); return cameraTrouble(e); }
    memo.set('');
    const mine = stream;
    try {
      video.srcObject = stream; await video.play();
      light = Smooth.createLight(stream.getVideoTracks()[0]); pick = Smooth.createPick({ swap: swapTracker, tried: !!liked.get(), web: !!navigator.gpu }); base = 0;
      if (byFrame) video.requestVideoFrameCallback(onCameraFrame); beat();
      goText.textContent = 'ينزّل متتبع الإيد…';
      await getFiles(p => { goBar.style.width = p * 100 + '%'; goText.textContent = 'ينزّل متتبع الإيد ' + HC.ar(Math.round(p * 100)) + '٪'; });
      goText.textContent = 'يجهّز…'; await new Promise(r => setTimeout(r, 60));
      if (!tracker) await startTracker();
    } catch (e) { stopAll(); return trouble('متتبع الإيد ما اشتغل', 'شوف الإنترنت مالتك وجرّب مرة ثانية. إذا ظل هيج، دزلي السطر اللي جوه.', e); }
    if (stream !== mine) return;
    mine.getVideoTracks()[0].onended = () => { if (stream === mine) { stopAll(); trouble('الكاميرا انطفت', 'اضغط الزر حتى ترجع تشتغل.'); } };
    seenAt = performance.now(); live = true; document.body.classList.add('live'); show();
    navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {});
  }
  function reset() { $('go').disabled = false; goText.textContent = 'شغّل الكاميرا'; goBar.style.width = 0; }
  function stopAll() {
    save(); micOff(); sheet.close();
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; live = open = false; video.srcObject = null; document.body.classList.remove('live');
    cube = Object.assign(HC.createCube(), { y: 0.3, spin: true, born: 1, nums: false });
    $('start').hidden = false; $('panel').hidden = $('rates').hidden = true; hint(''); reset();
  }
  function press() {
    for (const [id, on] of [['spin', cube.spin], ['freeze', cube.frozen], ['swap', cube.swap], ['nums', cube.nums], ['tRound', cube.tool === 'round'], ['tFace', cube.tool === 'face']]) $(id).setAttribute('aria-pressed', !!on);
  }
  const sheet = window.PrintSheet({ getCube: () => cube, onOpen() { cube.paused = true; HC.regrip(cube); }, onClose() { cube.paused = false; HC.regrip(cube); } });

  /* ---------- orders: the buttons and the voice do the same things ---------- */
  const mm = v => HC.ar(Math.round(v)) + ' ملم';
  function setTool(t) { cube.tool = t; if (t === 'face' && !cube.face) cube.face = HC.frontFace(cube); HC.regrip(cube); learned = Math.min(learned, 1); }
  const DO = {
    size(o) { cube.size = HC.clamp(o.mm ? o.mm / HC.BASE_MM : cube.size * o.by, 0.4, 2.5); return 'الضلع ' + mm(HC.BASE_MM * cube.size); },
    zoom(o) { cube.zoom = HC.clamp(cube.zoom * o.by, 0.45, 2.4); return o.by > 1 ? 'قرّبته' : 'بعّدته'; },
    round(o) { HC.setRound(cube, 'to' in o ? o.to : cube.round + o.by); return 'الحواف ' + HC.ar(Math.round(cube.round * 100)) + '٪'; },
    face(o) { setTool('face'); HC.showFace(cube, o.face); return 'وجه ' + HC.ar(o.face); },
    pull(o) {
      const i = o.face || cube.face || HC.frontFace(cube); setTool('face');
      if (o.face) HC.showFace(cube, i); else cube.face = i;
      HC.setDepth(cube, i, o.through ? CubeShape.MAX_DEPTH : o.back ? 0 : cube.depth[i] + (o.mm || 10) / HC.toMm(cube, 1));
      const d = CubeShape.resolve(cube.round, cube.depth);
      return 'وجه ' + HC.ar(i) + (CubeShape.isThrough(d, i) ? ' صار نافذ' : d[i] ? '، ' + mm(HC.toMm(cube, d[i])) + ' لجوه' : ' رجع مكانه');
    },
    turn(o) {
      const a = { right: [0, 1, 0, -1], left: [0, 1, 0, 1], up: [1, 0, 0, -1], down: [1, 0, 0, 1] }[o.way];
      cube.spin = false; cube.q = HC.qNorm(HC.qMul(HC.qAxis(a[0], a[1], a[2], a[3] * Math.PI / 4), cube.q)); return 'لفّيته';
    },
    spin(o) { cube.spin = o.on; return o.on ? 'ديدور' : 'وگف'; },
    freeze(o) { cube.frozen = o.on; return o.on ? 'جمّدته' : 'فكّيته'; },
    nums(o) { cube.nums = o.on; return o.on ? 'الأرقام طلعت' : 'الأرقام انضمت'; },
    undo() { return HC.undo(cube) ? 'رجّعت آخر خطوة' : 'ماكو شي أرجّعه'; },
    reset() { const past = cube.past; cube = Object.assign(HC.createCube(), { swap: cube.swap, nums: cube.nums, tool: cube.tool, paused: cube.paused, past }); return 'بدينا من جديد'; },
    print(o) { if (o.on) sheet.show(); else sheet.close(); return o.on ? 'لوحة الطباعة' : 'سدّيت اللوحة'; },
    download() { sheet.show(); $('pSave').focus(); return 'اضغط زر نزّل ملف STL'; }
  };
  function act(o) {
    if (['size', 'zoom', 'round', 'pull', 'face', 'turn', 'reset'].includes(o.do)) HC.remember(cube);
    const said = DO[o.do](o);
    if (!['freeze', 'nums', 'spin', 'print', 'download'].includes(o.do)) HC.regrip(cube);
    press(); if (sheet.open) sheet.refresh();
    return said;
  }
  const press1 = (id, order) => { $(id).onclick = () => tell(act(order())); };
  $('go').onclick = start;
  $('try').onclick = () => { trouble(''); show(); };
  $('stop').onclick = () => { stopAll(); trouble(''); };
  press1('spin', () => ({ do: 'spin', on: !cube.spin }));
  press1('freeze', () => ({ do: 'freeze', on: !cube.frozen }));
  press1('nums', () => ({ do: 'nums', on: !cube.nums }));
  press1('fresh', () => ({ do: 'reset' }));
  press1('undo', () => ({ do: 'undo' }));
  $('toPrint').onclick = () => act({ do: 'print', on: true });
  $('tRound').onclick = () => { setTool('round'); press(); };
  $('tFace').onclick = () => { setTool('face'); press(); };
  $('speed').onclick = () => { ratesOn = !ratesOn; $('speed').setAttribute('aria-pressed', ratesOn); $('rates').hidden = !ratesOn; text($('rates'), 'أحسب…'); };
  $('swap').onclick = () => { cube.swap = !cube.swap; cube.roles = {}; press(); };

  /* ---------- the voice ---------- */
  const Listen = window.SpeechRecognition || window.webkitSpeechRecognition, phone = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const EXAMPLES = 'گول مثلاً: كبّر، وجه ثلاثة، اسحبه لجوه، دوّر الحواف، لفه يمين، تراجع، اطبع';
  let ear = null, wanted = false, startedAt = 0, quick = 0, lastSaid = '', lastAt = 0;
  function voiceLine(big, small, no) { const v = $('voice'); v.hidden = false; const b = v.querySelector('b'); text(b, big); b.classList.toggle('no', !!no); text(v.querySelector('p'), small); }
  function heard(guesses) {
    const { text: words, orders } = CubeVoice.choose(guesses), now = performance.now();
    if (!words.trim() || words === lastSaid && now - lastAt < 1500) return; // some phones report the same words twice
    lastSaid = words; lastAt = now;
    if (!orders.length) return voiceLine('سمعت «' + words.trim() + '» وما عرفت شتريد', EXAMPLES, true);
    const done = orders.map(act).join('، '); voiceLine(done, 'سمعت: ' + words.trim());
    if (sheet.open) $('pSaid').textContent = done;
  }
  function listen() {
    if (!wanted) return;
    ear = new Listen(); ear.lang = 'ar-IQ'; ear.interimResults = true; ear.maxAlternatives = 4;
    ear.continuous = !phone; // phones repeat old words when they listen without a break
    ear.onresult = e => {
      quick = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i], guesses = Array.from(r, a => a.transcript);
        if (r.isFinal) heard(guesses); else if (guesses[0].trim()) voiceLine('… ' + guesses[0].trim(), '');
      }
    };
    ear.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      const said = { 'not-allowed': 'المايك ما انفتح. إذا هسه انطيت السماح، اضغط الصوت مرة ثانية. وداخل تطبيق Claude ما يشتغل، افتح الصفحة بـChrome.', 'service-not-allowed': 'هذا المتصفح ما يسمع أوامر. افتح الصفحة بـChrome.', 'audio-capture': 'ما لگيت مايك بهذا الجهاز.', network: 'تحويل الصوت لكتابة يحتاج إنترنت، وما گدرت أوصله.', 'language-not-supported': 'المتصفح ما يعرف العربي. افتح الصفحة بـChrome.' }[e.error];
      micOff(); voiceLine('الصوت ما يشتغل', said || 'صار خطأ: ' + e.error, true);
    };
    // The browser stops listening after a silence, so begin again; give up if it keeps stopping at once.
    ear.onend = () => {
      if (!wanted) return;
      quick = performance.now() - startedAt < 600 ? quick + 1 : 0;
      if (quick > 5) { micOff(); return voiceLine('الصوت وگف', 'اضغط الصوت حتى يرجع يسمع.', true); }
      setTimeout(listen, 120 + quick * 300);
    };
    ear.onstart = () => memo.set('');
    startedAt = performance.now();
    try { ear.start(); } catch (e) { console.warn(e); }
  }
  function micOff() { wanted = false; memo.set(''); if (ear) { ear.onend = null; try { ear.abort(); } catch (e) {} ear = null; } $('mic').setAttribute('aria-pressed', false); $('voice').hidden = true; }
  $('mic').onclick = () => {
    if (wanted) return micOff();
    if (!Listen) return voiceLine('الصوت ما يشتغل بهذا المتصفح', 'افتح الصفحة بـChrome.', true);
    save(); memo.set('mic'); wanted = true; quick = 0; $('mic').setAttribute('aria-pressed', true);
    voiceLine('أسمعك…', EXAMPLES + '. المتصفح يدز صوتك لخدمته حتى يصير كتابة.'); listen();
  };

  /* ---------- a finger or the mouse turns the cube too ---------- */
  let held = null;
  const spot = e => [e.clientX / innerWidth * view.width, e.clientY / innerHeight * view.height];
  view.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    const at = spot(e), on = open ? HC.faceAt(cube, ...at, view.width, view.height) : 0;
    held = { at, from: at, moved: false, on, pull: open && cube.tool === 'face' && on && !cube.frozen ? { start: cube.depth[on], q: cube.q } : null };
    if (!open) cube.spin = false;
    try { view.setPointerCapture(e.pointerId); } catch (x) {}
  });
  view.addEventListener('pointermove', e => {
    if (!held || !e.isPrimary || cube.frozen) return;
    const at = spot(e);
    if (!held.moved) { if (Math.hypot(at[0] - held.from[0], at[1] - held.from[1]) < 6) return; held.moved = true; if (open) HC.remember(cube); if (held.pull) cube.face = held.on; }
    if (held.pull) { cube.spin = false; HC.pullFace(cube, held.on, held.pull.start, held.pull.q, at[0] - held.from[0], at[1] - held.from[1], 0, view.width, view.height); press(); }
    else { const k = innerWidth / view.width; HC.drag(cube, (at[0] - held.at[0]) * k, (at[1] - held.at[1]) * k); HC.regrip(cube); }
    held.at = at;
  });
  view.addEventListener('pointerup', e => { if (e.isPrimary && held && !held.moved && open) { cube.face = held.on === cube.face && cube.tool !== 'face' ? 0 : held.on || cube.face; } if (e.isPrimary) held = null; });
  view.addEventListener('pointercancel', () => { held = null; });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cube.spin = false; cube.born = 1; }
  requestAnimationFrame(loop);
}
