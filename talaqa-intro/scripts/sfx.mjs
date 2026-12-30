// صوت الطلقة والتطشير، مولّد كله بالكود. بلا موسيقى.
import { writeFileSync } from 'node:fs';
import { rng } from '../src/rng.js';
const SR = 48000;
export function makeSound(info, file) {
  const N = Math.round(info.end * SR), L = new Float32Array(N), R = new Float32Array(N), r = rng(2024), n = () => r() * 2 - 1;
  const put = (t, buf, g = 1, pan = 0) => { const o = Math.round(t * SR), a = (pan + 1) * Math.PI / 4, gl = g * Math.cos(a) * 1.414, gr = g * Math.sin(a) * 1.414; for (let i = 0; i < buf.length; i++) { const k = o + i; if (k >= 0 && k < N) { L[k] += buf[i] * gl; R[k] += buf[i] * gr; } } };
  const make = (d, f) => { const b = new Float32Array(Math.round(d * SR)); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; };
  const lp = (b, fc) => { let y = 0, y2 = 0; const o = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { const f = typeof fc === 'function' ? fc(i / SR) : fc, a = 1 - Math.exp(-6.2832 * f / SR); y += a * (b[i] - y); y2 += a * (y - y2); o[i] = y2; } return o; };
  const hp = (b, f) => { const l = lp(b, f); return b.map((v, i) => v - l[i]); };
  const norm = (b, p = 1) => { let m = 1e-9; for (const v of b) m = Math.max(m, Math.abs(v)); return b.map((v) => v / m * p); };
  const reson = (b, f, d) => { const q = Math.exp(-1 / (d * SR)), c = 2 * q * Math.cos(6.2832 * f / SR); let a = 0, e = 0; return b.map((v) => { const y = v + c * a - q * q * e; e = a; a = y; return y; }); };

  // الطلقة
  const shot = info.impact - .15;
  put(shot, norm(hp(make(.05, (t) => n() * Math.exp(-t / .006)), 1200)), .8);
  put(shot, norm(lp(make(.4, (t) => n() * Math.exp(-t / .055)), (t) => 500 + 5200 * Math.exp(-t / .03))), .95);
  put(shot, make(.45, (t) => Math.sin(6.2832 * (46 * t + 110 * .045 * (1 - Math.exp(-t / .045)))) * Math.exp(-t / .11) * Math.min(1, t / .001)), .95);
  for (const [d, g, p] of [[.031, .3, -.7], [.057, .24, .7], [.093, .16, -.4], [.148, .11, .5]]) put(shot + d, norm(lp(make(.2, (t) => n() * Math.exp(-t / .04)), 2400)), g, p);
  for (const p of [-.9, .9]) put(shot + .02, norm(lp(make(1.6, (t) => n() * Math.exp(-t / .33) * Math.min(1, t / .01)), (t) => 260 + 1500 * Math.exp(-t / .2))), .2, p);

  // حبة تكسير وحدة: جبس يابس
  const grain = (pitch) => { const f = pitch * (900 + 5200 * r() * r()), d = .004 + .016 * r(); const e = make(.09, (t) => n() * Math.exp(-t / .0016)); const a = reson(e, Math.min(f, 15000), d), b = reson(e, Math.min(f * (1.5 + r()), 17000), d * .6); return norm(a.map((v, i) => v + .5 * b[i])); };
  const shatter = (t, g, pan, slow = 1) => {
    put(t, norm(hp(make(.05 * slow, (x) => n() * Math.exp(-x / (.007 * slow))), 700 / slow)), .55 * g, pan);
    put(t, norm(lp(make(.16 * slow, (x) => n() * Math.exp(-x / (.03 * slow))), 1500 / slow)), .55 * g, pan);
    put(t, make(.2 * slow, (x) => Math.sin(6.2832 * (150 / slow * x)) * Math.exp(-x / (.035 * slow))), .4 * g, pan);
    for (let i = 0; i < 70; i++) { const x = -Math.log(1 - r() * .97) * .075 * slow; put(t + x, grain(1 / Math.sqrt(slow)), g * (.08 + .5 * r() ** 3) * Math.exp(-x / (.22 * slow)), pan + n() * .4); }
  };

  // أول اختراق: بطيء وغليظ، ووياه هواء الطلقة وهي تدور
  shatter(info.impact, .95, -.15, 3.4);
  put(info.impact, make(.7, (t) => Math.sin(6.2832 * (38 * t + 30 * .12 * (1 - Math.exp(-t / .12)))) * Math.exp(-t / .3) * Math.min(1, t / .004)), .6);
  put(info.impact + .02, norm(lp(make(info.slow + .1, (t) => n() * Math.sin(Math.PI * Math.min(1, t / (info.slow + .1))) * (.6 + .4 * Math.sin(6.2832 * t * 3))), 420)), .3);
  // رجوع السرعة
  const back = info.impact + info.slow - .1;
  put(back, norm(hp(lp(make(.34, (t) => n() * (t < .2 ? (t / .2) ** 2.4 : Math.exp(-(t - .2) / .05))), (t) => 500 + 7000 * Math.min(1, t / .2) ** 2), 250)), .42);
  info.letters.slice(1).forEach((l, i) => shatter(l.t, .8 + .07 * i, -.5 + i * .28));
  // القطع تنزل وتخف
  const last = info.letters.at(-1).t;
  for (let i = 0; i < 300; i++) { const x = -Math.log(1 - r() * .985) * .36; if (last + x > info.end - .3) continue; put(last + .04 + x, grain(1.1), (.03 + .24 * r() ** 4) * Math.exp(-x / 1.1), n() * .8); }

  let m = 0; const lim = (v) => Math.tanh(v * 1.25); for (let i = 0; i < N; i++) { L[i] = lim(L[i]); R[i] = lim(R[i]); m = Math.max(m, Math.abs(L[i]), Math.abs(R[i])); }
  const g = .7 / m, fade = .25 * SR, d = Buffer.alloc(44 + N * 4);
  d.write('RIFF'); d.writeUInt32LE(36 + N * 4, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(2, 22); d.writeUInt32LE(SR, 24); d.writeUInt32LE(SR * 4, 28); d.writeUInt16LE(4, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { const f = Math.min(1, (N - i) / fade) * g * 32767; d.writeInt16LE(Math.round(L[i] * f), 44 + i * 4); d.writeInt16LE(Math.round(R[i] * f), 46 + i * 4); }
  writeFileSync(file, d);
}
