// Keeps the picture smooth. Three parts, all fed about once a second by app.js:
// createPulse counts, createLight stops the camera slowing down in weak light, createPick chooses the hand reader.
(root => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), middle = l => l.length ? l.slice().sort((a, b) => a - b)[l.length >> 1] : 0;

  /* ---------- how many pictures a second ---------- */
  // shown: the browser's own count of camera pictures, which goes on even when the page misses some.
  function createPulse() {
    let frames = 0, cam = null, start = null, took = [];
    return {
      screen(now) { if (start === null) start = now; else frames++; },
      camera(now, shown) { if (!cam) cam = { t0: now, n0: shown }; cam.t = now; cam.n = shown; },
      answer(ms) { took.push(ms); },
      take(now) {
        const r = { screen: start === null || now <= start ? 0 : frames * 1000 / (now - start), camera: cam && cam.t > cam.t0 ? (cam.n - cam.n0) * 1000 / (cam.t - cam.t0) : 0, took: middle(took) };
        frames = 0; start = now; took = []; cam = cam && { t0: cam.t, n0: cam.n, t: cam.t, n: cam.n }; return r;
      }
    };
  }

  /* ---------- weak light ---------- */
  // Chrome on Android lets the camera take longer, so fewer, pictures in weak light (15 a second or less), and
  // asking for a frame rate does not change that. Where the phone allows it, this sets a short exposure by hand
  // and makes up for it with sensitivity (ISO), so the picture stays about as bright, with a little more grain.
  const SHORT = 300; // in 1/10000 s: 30 ms, which leaves room for 30 pictures and does not flicker under 50 Hz lamps
  const LOW = 23;    // pictures a second; under this the movement looks broken
  function createLight(track) {
    const read = f => { try { return (track[f] && track[f]()) || {}; } catch (e) { return {}; } };
    let on = false, off = false, slow = 0, wait = 0, since = 0, was = 0, goal = 0, iso = 0, range = null, ago = 1e9, stay = false;
    const auto = () => { on = false; ago = 0; slow = 0; wait = 5; return track.applyConstraints({ advanced: [{ exposureMode: 'continuous' }] }); };
    const set = () => track.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: SHORT, iso: Math.round(iso) }] });
    async function step(fps, bright) {
      ago++;
      if (wait > 0) { wait--; return; }
      if (!on) {
        slow = fps > 3 && fps < LOW ? slow + 1 : 0; if (slow < 2) return;
        const can = read('getCapabilities'), now = read('getSettings');
        if (!(can.exposureMode || []).includes('manual') || !can.exposureTime || !can.iso || can.exposureTime.max < SHORT || can.exposureTime.min > SHORT) { off = true; return; }
        range = can.iso; goal = clamp(bright, 60, 130); was = fps; since = 0;
        iso = clamp(now.iso > 0 ? now.iso * Math.max(1, (now.exposureTime || SHORT) / SHORT) : range.max * 0.5, range.min, range.max);
        stay = ago < 30; // slow again soon after giving it back: keep hold this time
        on = true; wait = 1; return set();
      }
      since++;
      if (since >= 3 && fps < Math.max(LOW, was * 1.2)) { off = true; return auto(); } // it did not help
      const want = clamp(iso * clamp(Math.pow(goal / Math.max(bright, 1), 2.2), 0.4, 2.5), range.min, range.max);
      if (bright < goal * 0.5 && iso >= range.max * 0.98) { off = true; return auto(); } // too dark to see the hand
      if (!stay && iso <= range.min * 2 && bright > goal * 1.1) return auto();                    // plenty of light again
      if (Math.abs(Math.log(want / iso)) > 0.25) { iso = want; wait = 1; return set(); }
    }
    return { get on() { return on; }, get touched() { return on || ago < 1e8; }, async check(fps, bright) { if (off) return; try { await step(fps, bright); } catch (e) { console.warn(e); on = false; off = true; } } };
  }

  /* ---------- which hand reader ---------- */
  // On a phone the reader and the screen share one graphics chip. A reader that is quick by itself can still hold
  // up the camera picture. So when the picture is rough, the other reader gets a turn, and the better one stays.
  const cost = r => 2000 / Math.max(r.screen, 1) + 2000 / Math.max(r.camera, 1) + r.took;
  // base: the camera's own rate, counted before any reader was running.
  // web: this browser has WebGPU, so the WebGPU reader gets a turn too, once the first question is settled.
  // It only counts while a hand is up. swap answers false when the new reader is slower from the start.
  function createPick({ swap, tried, web }) {
    let calm = 0, idle = 0, state = tried ? 'done' : 'watch', rough = 0, skip = 3, first = null, seen = [], recent = [], best = null, busy = false;
    const mean = l => ({ kind: l[0].kind, screen: middle(l.map(r => r.screen)), camera: middle(l.map(r => r.camera)), took: middle(l.map(r => r.took)) });
    return {
      get best() { return best; },
      async check(r) {
        if (state === 'done' || busy || !r.kind) return;
        if (skip > 0) { skip--; return; }
        busy = true;
        try {
          if (state === 'watch') {
            recent.push(r); if (recent.length > 4) recent.shift();
            rough = r.screen < 42 || r.base && r.camera < r.base * 0.7 ? rough + 1 : 0; calm = rough ? 0 : calm + 1;
            if (web && calm >= 6) { state = 'hand'; seen = []; return; }
            if (rough < 4) return;
            first = mean(recent); state = 'try'; skip = 2; await swap(first.kind === 'CPU' ? 'GPU' : 'CPU');
          } else if (state === 'hand') {
            if (!r.hand || !r.took) return;
            seen.push(r); if (seen.length < 4) return;
            first = mean(seen); seen = []; state = 'web'; skip = 2;
            if (await swap('WEB-' + first.kind, first.took) === false) { state = 'done'; best = first.kind; }
          } else if (state === 'web') {
            if (r.kind === first.kind) { state = 'done'; best = first.kind; return; } // it did not see the same hand
            idle = r.took ? 0 : idle + 1; if (idle < 8) { if (!r.hand || !r.took) return; seen.push(r); if (seen.length < 5) return; }
            state = 'done'; best = r.kind;
            if (idle >= 8 || cost(mean(seen)) > cost(first) * 0.95) { best = first.kind; await swap(first.kind); }
          } else {
            if (r.kind === first.kind) { state = web ? 'hand' : 'done'; best = first.kind; return; } // the other one could not start
            seen.push(r); if (seen.length < 5) return;
            const other = mean(seen); state = web ? 'hand' : 'done'; seen = []; skip = 2; best = other.kind;
            if (cost(other) > cost(first) * 0.9) { best = first.kind; await swap(first.kind); }
          }
        } catch (e) { console.warn(e); state = 'done'; best = first && first.kind; }
        finally { busy = false; }
      }
    };
  }
  root.Smooth = { createPulse, createLight, createPick };
})(typeof window !== 'undefined' ? window : globalThis);
