// The printer sheet: the cube standing on a printer bed, its measurements, and the STL file.
(function (root) {
  'use strict';
  const S = root.CubeShape, HC = root.HandCube, ar = HC.ar, $ = id => document.getElementById(id);
  const PLA = 1.24; // grams in a cubic centimetre
  root.PrintSheet = function ({ getCube, onOpen, onClose }) {
    const sheet = $('print'), view = $('bed'), ctx = view.getContext('2d');
    let down = 4, tris = null, yaw = -0.6, held = null, mesh = null;
    const mm = () => HC.BASE_MM * getCube().size;
    const one = v => ar(v.toFixed(1));

    function refresh() {
      const c = getCube(); tris = S.triangles(c.round, c.depth, mm(), down); mesh = S.build(c.round, c.depth, 10);
      const cm3 = S.volume(tris) / 1000, side = one(mm());
      $('pSize').textContent = `${side} × ${side} × ${side} ملم`;
      $('pVol').textContent = one(cm3) + ' سم³';
      $('pWeight').textContent = ar(Math.max(1, Math.round(cm3 * PLA))) + ' غم';
      $('pFile').textContent = ar(Math.max(1, Math.round((84 + tris.length * 50) / 1024))) + ' ك.ب';
      $('pSide').textContent = ar(mm().toFixed(0)) + ' ملم';
      $('pNote').textContent = S.needsSupport(c.round, c.depth, down) ? 'بهذا الوضع يحتاج دعامات: فعّل Support ببرنامج الطابعة.' : 'بهذا الوضع ينطبع بدون دعامات.';
      for (const b of $('pDown').children) b.setAttribute('aria-pressed', +b.value === down);
      draw();
    }
    function draw() {
      const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(view.clientWidth * k), H = Math.round(view.clientHeight * k); if (!W || !mesh) return;
      if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
      ctx.clearRect(0, 0, W, H);
      // Bed lines are 1 cm apart, so the size reads true against them.
      const side = mm(), bed = Math.max(6, Math.ceil(side * 1.7 / 20)) * 10, ca = Math.cos(yaw), sa = Math.sin(yaw), tilt = 0.5, ct = Math.cos(tilt), st = Math.sin(tilt), far = bed * 5;
      const zoom = Math.min(W / (bed * 2.95), H / (bed * 1.5 + side * 0.75));
      const eye = ([x, y, z]) => { const a = x * ca - y * sa, b = x * sa + y * ca, t = z - side * 0.36; return [a, b * st + t * ct, b * ct - t * st]; }; // right, up, away
      const pro = p => { const [a, b, c] = eye(p), f = zoom * far / (far + c); return [W / 2 + a * f, H / 2 - b * f]; };
      const path = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); };
      path([[-bed, -bed, 0], [bed, -bed, 0], [bed, bed, 0], [-bed, bed, 0]].map(pro)); ctx.closePath(); ctx.fillStyle = '#16211f'; ctx.fill();
      ctx.lineWidth = k * 0.8; ctx.strokeStyle = 'rgba(214,255,248,.2)'; ctx.beginPath();
      for (let t = -bed; t <= bed; t += 10) { ctx.moveTo(...pro([t, -bed, 0])); ctx.lineTo(...pro([t, bed, 0])); ctx.moveTo(...pro([-bed, t, 0])); ctx.lineTo(...pro([bed, t, 0])); }
      ctx.stroke();
      const turn = S.faceTurn(down), h = side / 2, at = p => { const g = turn(p); return [g[0] * h, g[1] * h, (g[2] + 1) * h]; };
      const seen = q => { const n = eye(turn(q.n)), z = eye([0, 0, 0]), a = [n[0] - z[0], n[1] - z[1], n[2] - z[2]], p = eye(at(q.p[0])); return a[0] * p[0] + a[1] * p[1] + a[2] * (p[2] + far) < 0; };
      const fill = q => {
        const n = turn(q.n), a = n[0] * ca - n[1] * sa, light = 0.42 + 0.4 * Math.max(0, n[2]) + 0.2 * Math.max(0, -a) + 0.08 * a, l = q.inner ? light * 0.72 : light;
        path(q.p.map(p => pro(at(p)))); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle = `rgb(${Math.round(70 * l)},${Math.round(236 * l)},${Math.round(214 * l)})`; ctx.fill(); ctx.stroke();
      };
      ctx.lineJoin = 'round'; ctx.lineWidth = k * 0.7;
      // The hollows first, each seen only through its own opening, then the outside over them.
      const deep = mesh.quads.filter(q => q.inner && seen(q)).map(q => [q, q.p.reduce((s, p) => s + eye(at(p))[2], 0) / q.p.length]).sort((a, b) => b[1] - a[1]);
      for (const f of mesh.faces) if (f && f.hole && seen(f)) { ctx.save(); path(f.hole.map(p => pro(at(p)))); ctx.closePath(); ctx.clip(); for (const [q] of deep) fill(q); ctx.restore(); }
      const shell = mesh.quads.filter(q => !q.inner && seen(q)); for (const q of shell) fill(q);
      ctx.font = `700 ${Math.max(12 * k, side * zoom * 0.2)}px Cairo, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#04201d';
      if (getCube().nums) mesh.faces.forEach((f, i) => { if (f && !f.hole && seen(f) && S.flat(getCube().round) > 0.3) ctx.fillText(ar(i), ...pro(at(f.n))); });
    }

    view.addEventListener('pointerdown', e => { held = e.clientX; try { view.setPointerCapture(e.pointerId); } catch (x) {} });
    view.addEventListener('pointermove', e => { if (held === null) return; yaw += (e.clientX - held) * 0.01; held = e.clientX; draw(); });
    for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, () => { held = null; });
    view.addEventListener('keydown', e => { const s = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key]; if (s) { yaw += s; draw(); } });
    addEventListener('resize', () => sheet.open && draw());
    $('pDown').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { down = +b.value; refresh(); } });
    for (const [id, by] of [['pLess', -5], ['pMore', 5]]) $(id).onclick = () => { resize(Math.round(mm() / 5) * 5 + by); refresh(); };
    const resize = v => { const c = getCube(); HC.remember(c); c.size = HC.clamp(v / HC.BASE_MM, 0.4, 2.5); HC.regrip(c); };
    $('pClose').onclick = () => sheet.close();
    sheet.addEventListener('close', () => { onClose(); });
    sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

    /* ---------- saving ---------- */
    const inClaude = !!(root.claude && root.claude.use);
    let saver = null, asked = inClaude ? root.claude.use('downloads').then(d => saver = d, () => null) : Promise.resolve(null);
    const say = t => { $('pSaid').textContent = t; };
    const WHY = { declined: 'ما انحفظ. اضغط الزر مرة ثانية إذا تريده.', rate_limited: 'اكو طلب تنزيل مفتوح. كمّله، وبعدين جرّب مرة ثانية.' };
    $('pSave').onclick = async () => {
      const name = `mukaab-${mm().toFixed(0)}mm.stl`, data = S.stl(tris);
      say('');
      if (!inClaude) { // opened outside Claude, from its own folder
        const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: 'model/stl' })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
        return say('نزل الملف: ' + name);
      }
      if (!saver) { say('يجهّز…'); await Promise.race([asked, new Promise(r => setTimeout(r, 4000))]); }
      if (!saver) return say('التنزيل ما يشتغل هنا. افتح الصفحة بمتصفح Chrome، وسجّل دخولك بـClaude.');
      try { await saver.save({ filename: name, data }); say('انحفظ الملف. افتحه ببرنامج الطابعة، مثل Bambu Studio أو Cura.'); }
      catch (e) { say(WHY[e && e.code] || 'التنزيل ما يشتغل هنا. افتح الصفحة بمتصفح Chrome.'); }
    };
    return {
      get open() { return sheet.open; },
      show() { if (sheet.open) return; const c = getCube(); down = S.bestDown(c.round, c.depth); say(''); onOpen(); sheet.showModal(); refresh(); },
      close() { if (sheet.open) sheet.close(); }, refresh
    };
  };
})(window);
