// Makes every "code" sound in sfx/ from scratch: no samples, no downloads, no packages. Same output every run.
//   node make-sfx.mjs [out-dir] [name ...]
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const SR = 48000, TAU = Math.PI * 2;
const {sin, exp, min, max, abs, pow, PI} = Math;

// ---------- tools ----------
let state = 1;
const seed = (n) => { state = n * 7919 + 17; };
const rnd = () => ((state = (state * 48271) % 2147483647) / 2147483647);
const nz = () => rnd() * 2 - 1;
const buf = (sec) => new Float64Array(Math.round(sec * SR));
const gen = (sec, fn) => buf(sec).map((_, i, a) => fn(i / SR, i / a.length));
const osc = (sec, freq, env, wave = (x) => sin(TAU * x)) => { let ph = 0; return gen(sec, (t, p) => { ph += freq(p, t) / SR; return wave(ph) * env(p, t); }); };
const env = (a, t) => (T) => min(1, T / a) * exp(-max(0, T - a) / t); // attack seconds, decay time constant
const hump = (peak, up = 2, down = 2) => (p) => (p < peak ? pow(p / peak, up) : pow((1 - p) / (1 - peak), down));
const mul = (b, fn) => b.map((x, i) => x * fn(i / SR, i / b.length));
// State variable filter: the cutoff may move during the sound
const svf = (b, cut, q = 0.8, mode = 'lp') => { let lo = 0, bd = 0; const f = typeof cut === 'function' ? cut : () => cut;
  return b.map((x, i) => { const g = Math.tan(PI * min(0.45, max(20, f(i / b.length, i / SR)) / SR)), k = 1 / q, a = 1 / (1 + g * (g + k));
    const hp = (x - (g + k) * bd - lo) * a, bp = g * hp + bd, lp = g * bp + lo; bd = g * hp + bp; lo = g * bp + lp; return mode === 'lp' ? lp : mode === 'hp' ? hp : bp * k; }); };
const lp = (b, c, q) => svf(b, c, q, 'lp'), hp = (b, c, q) => svf(b, c, q, 'hp'), bp = (b, c, q) => svf(b, c, q, 'bp');
const mix = (sec, ...parts) => { const o = buf(sec); for (const [b, at = 0, g = 1] of parts) { const s = Math.round(at * SR); for (let i = 0; i < b.length && s + i < o.length; i++) if (s + i >= 0) o[s + i] += b[i] * g; } return o; };
const drive = (b, g) => b.map((x) => Math.tanh(x * g));
const norm = (b, to = 1) => { const m = b.reduce((a, x) => max(a, abs(x)), 1e-9); return b.map((x) => (x / m) * to); };
// Small room or hall. Left and right get different delays, so the tail is wide.
const room = (b, sec, decay, bright, side) => { const n = Math.round((b.length / SR + sec) * SR), o = new Float64Array(n);
  for (const d0 of [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617]) { const d = Math.round((d0 + side * 0.0011) * SR), fb = pow(0.001, d / SR / decay), line = new Float64Array(d); let y = 0;
    for (let i = 0; i < n; i++) { const out = line[i % d]; y += bright * (out - y); line[i % d] = (b[i] ?? 0) + y * fb; o[i] += out / 6; } }
  for (const [d1, g] of [[0.0051, 0.6], [0.0017, 0.6]]) { const d = Math.round(d1 * SR), line = new Float64Array(d); for (let i = 0; i < n; i++) { const z = line[i % d], v = o[i] + z * -g; line[i % d] = v; o[i] = z + v * g; } }
  return o; };
const wide = (b, sec, decay, bright, wet) => [0, 1].map((s) => mix(b.length / SR + sec, [b], [room(b, sec, decay, bright, s), 0, wet]));
const pan = (b, from, to) => [0, 1].map((s) => mul(b, (_, p) => { const x = (from + (to - from) * p + 1) * PI / 4; return s ? sin(x) : Math.cos(x); }));
const both = (l, r = l) => [l, r];
const white = (sec) => gen(sec, nz);
const crush = (b, hold, bits) => { let h = 0; return b.map((x, i) => { if (i % hold === 0) h = Math.round(x * bits) / bits; return h; }); };
const saw = (x) => 2 * (x - Math.floor(x)) - 1;
const square = (x) => (x - Math.floor(x) < 0.5 ? 1 : -1);

// Air rushing past: two noise bands that rise and fall in pitch with the speed
const air = (sec, peak, lo, hi, up = 2, down = 2) => { const h = hump(peak, up, down), n = white(sec);
  return mul(mix(sec, [bp(n, (p) => lo + (hi - lo) * h(p), 0.9), 0, 1], [bp(white(sec), (p) => (lo + (hi - lo) * h(p)) * 2.3, 1.4), 0, 0.45], [lp(white(sec), (p) => 120 + lo * h(p)), 0, 0.5]), (_, p) => h(p)); };
// A hard thing breaking: many short ringing chips
const chips = (sec, count, spread, f0, f1, ring) => { const o = buf(sec); for (let n = 0; n < count; n++) { const at = pow(rnd(), spread) * (sec - 0.12), f = f0 * pow(f1 / f0, rnd()), d = ring * (0.4 + rnd()), g = (0.25 + 0.75 * rnd()) * exp(-at * 2.2), s = Math.round(at * SR), len = Math.round(min(d * 7, sec - at) * SR);
    const p1 = rnd() * TAU, r2 = 1.6 + rnd() * 1.3; for (let i = 0; i < len && s + i < o.length; i++) { const t = i / SR; o[s + i] += g * min(1, t * 4000) * exp(-t / d) * (sin(TAU * f * t + p1) + 0.5 * sin(TAU * f * r2 * t)); } } return o; };

// ---------- the sounds ----------
const S = {
  // movement
  'whoosh-short': () => pan(air(0.42, 0.45, 350, 2600), -0.5, 0.5),
  'whoosh-long': () => pan(air(1.05, 0.55, 220, 1900, 2.4, 1.8), -0.7, 0.7),
  'whoosh-deep': () => pan(mix(0.9, [air(0.9, 0.5, 90, 700)], [osc(0.9, (p) => 48 + 30 * hump(0.5)(p), hump(0.5)), 0, 0.5]), 0.4, -0.4),
  'whip': () => pan(mix(0.26, [air(0.26, 0.62, 900, 6500, 3, 1.4)], [hp(mul(white(0.02), (t) => exp(-t * 260)), 2500), 0.155, 0.9]), -0.8, 0.6),
  // building up to a cut
  'riser': () => { const e = (p) => pow(p, 2.2) * min(1, (1 - p) * 40); return both(...[0, 1].map((s) => mix(1.8, [mul(bp(white(1.8), (p) => 300 + 5200 * p * p, 1.6), (_, p) => e(p))], [osc(1.8, (p) => (110 + s * 1.2) * pow(4, p), (p) => e(p) * 0.35, saw), 0, 0.6]))); },
  'suck-in': () => both(...[0, 1].map((s) => { const b = room(mul(white(0.09), (t) => exp(-t * 30)), 0.75, 0.9, 0.55, s); return mul(b.slice().reverse(), (_, p) => pow(p, 0.7) * min(1, (1 - p) * 60)); })),
  // weight
  'sub-drop': () => both(drive(osc(1.5, (p, t) => 34 + 92 * exp(-t * 5.5), (_, t) => env(0.004, 0.42)(t)), 1.5)),
  'boom': () => wide(mix(0.9, [drive(osc(0.9, (p, t) => 42 + 75 * exp(-t * 14), (_, t) => env(0.002, 0.26)(t)), 1.8)], [lp(mul(white(0.4), (t) => exp(-t * 14)), 900), 0, 0.7]), 1.1, 1.5, 0.25, 0.4),
  'hit-dry': () => both(mix(0.3, [drive(osc(0.3, (p, t) => 70 + 190 * exp(-t * 38), (_, t) => env(0.001, 0.06)(t)), 1.6)], [lp(mul(white(0.05), (t) => exp(-t * 90)), 3200), 0, 0.8])),
  // digital
  'glitch-burst': () => { const mk = () => { const o = buf(0.42); let i = 0; while (i < o.length) { const len = Math.round((0.012 + rnd() * 0.045) * SR), f = 90 * pow(40, rnd()), kind = rnd(), g = rnd() > 0.25 ? 0.4 + 0.6 * rnd() : 0, h = 2 + Math.floor(rnd() * 22); let last = 0; for (let j = 0; j < len && i < o.length; j++, i++) { if (j % h === 0) last = kind < 0.45 ? square(f * j / SR) : kind < 0.8 ? nz() : saw(f * 3 * j / SR); o[i] = last * g; } } return mul(o, (t, p) => min(1, (1 - p) * 12)); }; const a = mk(); return [mix(0.42, [a], [mk(), 0, 0.35]), mix(0.42, [a, 0.0007], [mk(), 0, 0.35])].map((b) => lp(b, 9000)); },
  'pixel-melt': () => both(...[0, 1].map((s) => mul(mix(0.6, [crush(osc(0.6, (p) => (1500 + s * 9) * pow(0.05, p), () => 1, square), 6, 6), 0, 0.35], [crush(bp(white(0.6), (p) => 4200 * pow(0.08, p), 1.4), 9, 10)]), (t, p) => min(1, t * 90) * pow(1 - p, 1.3)))),
  'ticks': () => { const o = [buf(0.36), buf(0.36)]; for (let n = 0; n < 9; n++) { const at = 0.034 * n + rnd() * 0.008, c = mul(mix(0.03, [bp(white(0.03), 2200 + rnd() * 2600, 3)], [osc(0.03, () => 900 + rnd() * 60, () => 0.4)]), (t) => min(1, t * 3000) * exp(-t * 210)), l = rnd(); o[0] = mix(0.36, [o[0]], [c, at, 0.4 + l * 0.6]); o[1] = mix(0.36, [o[1]], [c, at, 1 - l * 0.6]); } return o; },
  'zap-invert': () => wide(mix(0.3, [drive(osc(0.3, (p, t) => 160 + 2600 * exp(-t * 26), (_, t) => env(0.001, 0.075)(t), saw), 1.3), 0, 0.5], [hp(mul(white(0.05), (t) => exp(-t * 110)), 1800), 0, 0.6]), 0.35, 0.4, 0.6, 0.4),
  // light
  'light-bloom': () => both(...[0, 1].map((s) => mix(1.3, ...[440, 659.3, 880, 1318.5, 1760].map((f, n) => [osc(1.3, () => f * (1 + (s ? 1 : -1) * 0.0016), (p, t) => pow(min(1, t / 0.38), 2) * exp(-max(0, t - 0.38) * 3.4) / (1 + n * 0.7))]), [mul(bp(white(1.3), (p) => 1500 + 5500 * hump(0.3)(p), 1), (t) => pow(min(1, t / 0.38), 3) * exp(-max(0, t - 0.38) * 5)), 0, 0.5]))),
  'light-streaks': () => { const o = [buf(2), buf(2)]; for (let n = 0; n < 16; n++) { const at = rnd() * 1.35, d = 0.25 + rnd() * 0.35, f = 1800 + rnd() * 4200, dir = rnd() > 0.5 ? 1 : -1, b = pan(mul(bp(white(d), (p) => f * (1 + dir * 0.5 * p), 7), (_, p) => hump(0.3)(p)), -dir, dir); [0, 1].forEach((s) => { o[s] = mix(2, [o[s]], [b[s], at, 0.5 + rnd() * 0.5]); }); } const t = air(2, 0.35, 260, 1100, 1.5, 1.5); return o.map((b) => mix(2, [b], [t, 0, 0.6])); },
  // camera and paper
  'shutter': () => { const c = (sec, f, k) => mul(mix(sec, [bp(white(sec), f, 1.2)], [osc(sec, () => f * 0.31, () => 0.5)]), (t) => min(1, t * 5000) * exp(-t * k)); return wide(mix(0.24, [c(0.05, 3400, 130)], [c(0.03, 5200, 220), 0.022, 0.5], [c(0.07, 2300, 95), 0.092, 0.85], [mul(bp(white(0.09), 1900, 2), (t, p) => (0.5 + 0.5 * square(t * 95)) * hump(0.4)(p)), 0.12, 0.16]), 0.12, 0.16, 0.5, 0.25); },
  'flash-pop': () => wide(mix(0.55, [mul(lp(white(0.12), 5200), (t) => exp(-t * 55))], [osc(0.12, (p, t) => 110 + 260 * exp(-t * 40), (_, t) => env(0.001, 0.03)(t)), 0, 0.8], [osc(0.5, (p) => 5200 + 3800 * p, (p) => 0.05 * hump(0.3)(p)), 0.05]), 0.25, 0.35, 0.5, 0.35),
  'paper-tear': () => { const o = buf(0.62); let i = 0; while (i < o.length) { const p = i / o.length, gap = Math.round((0.0006 + rnd() * rnd() * 0.0065 * (1.2 - 0.7 * hump(0.6)(p))) * SR), g = (0.2 + rnd() * 0.8) * (0.35 + 0.65 * hump(0.6, 0.7, 0.5)(p)), k = 700 + rnd() * 1900; for (let j = 0; j < 260 && i + j < o.length; j++) o[i + j] += nz() * g * exp(-j / SR * k); i += max(12, gap); } const b = mix(0.62, [bp(o, (p) => 1700 + 2300 * p, 0.6)], [mul(bp(white(0.62), (p) => 2600 + 2400 * p, 0.8), (_, p) => hump(0.6, 0.8, 0.5)(p)), 0, 0.22]); return pan(mul(b, (t, p) => min(1, t * 120) * min(1, (1 - p) * 14)), -0.45, 0.45); },
  'dust-puff': () => both(...[0, 1].map(() => mix(1.4, [mul(lp(white(1.4), (p, t) => 260 + 2400 * exp(-t * 6)), (t) => env(0.012, 0.3)(t))], [osc(0.4, (p, t) => 50 + 40 * exp(-t * 12), (_, t) => env(0.004, 0.1)(t)), 0, 0.5]))),
  // the shot, in the order it happens
  'gunshot': () => { const crack = mul(white(0.03), (t) => exp(-t * 210)), body = lp(mul(white(0.35), (t) => exp(-t * 19)), (p, t) => 500 + 7000 * exp(-t * 28)), thump = osc(0.35, (p, t) => 48 + 130 * exp(-t * 24), (_, t) => env(0.0008, 0.07)(t)); const dry = drive(mix(0.4, [crack, 0, 1.5], [body, 0, 1.7], [thump, 0, 1.3]), 2.4); return [0, 1].map((s) => mix(2.1, [dry], [lp(room(dry, 1.7, 1.7, 0.42, s), 3800), 0.012, 0.45], [lp(dry, 1400), 0.21 + s * 0.017, 0.12])); },
  'bullet-by': () => pan(mix(0.5, [hp(mul(white(0.012), (t) => exp(-t * 500)), 1500), 0.17, 0.6], [mul(bp(white(0.5), (p) => (p < 0.36 ? 5200 : 5200 * pow(0.28, (p - 0.36) / 0.64)), 5), (_, p) => hump(0.36, 3, 2)(p)), 0, 1.4], [osc(0.5, (p) => (p < 0.36 ? 3100 : 3100 * pow(0.42, (p - 0.36) / 0.64)), (p) => 0.18 * hump(0.36, 4, 2.4)(p))]), -1, 1),
  'pierce': () => wide(mix(0.32, [drive(osc(0.2, (p, t) => 90 + 420 * exp(-t * 60), (_, t) => env(0.0006, 0.035)(t)), 2)], [bp(mul(white(0.05), (t) => exp(-t * 120)), 2600, 0.7), 0, 1.3], [chips(0.3, 9, 1.4, 900, 3400, 0.006), 0.012, 0.35]), 0.2, 0.25, 0.5, 0.3),
  'shatter': () => { const L = () => mix(1.7, [hp(mul(white(0.14), (t) => exp(-t * 34)), 1800), 0, 1], [drive(osc(0.16, (p, t) => 95 + 210 * exp(-t * 40), (_, t) => env(0.001, 0.04)(t)), 1.6), 0, 0.7], [chips(1.7, 150, 3.2, 1700, 9500, 0.022), 0.004, 0.5], [chips(1.6, 34, 1.5, 2600, 7800, 0.05), 0.1, 0.3]); return [L(), L()].map((b) => drive(norm(b), 2.6)); },
  'debris-fall': () => { const L = () => { const o = buf(1.6); for (let n = 0; n < 46; n++) { const at = 0.02 + pow(rnd(), 1.4) * 1.35, f = 260 * pow(9, rnd()), k = 60 + rnd() * 130, b = bp(mul(white(0.08), (t) => min(1, t * 3000) * exp(-t * k)), f, 2.2), g = (0.3 + rnd() * 0.7) * exp(-at * 1.3), s = Math.round(at * SR); for (let i = 0; i < b.length && s + i < o.length; i++) o[s + i] += b[i] * g; } return o; }; return [L(), L()].map((b) => mix(1.6, [b], [mul(lp(white(1.6), 700), (t) => env(0.03, 0.35)(t)), 0, 0.12])); },
};

// ---------- write ----------
const [out = join(import.meta.dirname, '../sfx'), ...only] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
Object.entries(S).forEach(([name, make], n) => {
  if (only.length && !only.includes(name)) return;
  seed(n + 1);
  let [l, r] = make(); const len = max(l.length, r.length), m = max(...[l, r].map((b) => b.reduce((a, x) => max(a, abs(x)), 0))), k = 0.708 / m; // peak at -3 dB
  const wav = Buffer.alloc(44 + len * 4); wav.write('RIFF', 0); wav.writeUInt32LE(36 + len * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(len * 4, 40);
  const fade = 0.006 * SR; for (let i = 0; i < len; i++) { const e = min(1, (len - 1 - i) / fade); wav.writeInt16LE(Math.round((l[i] ?? 0) * k * e * 32767), 44 + i * 4); wav.writeInt16LE(Math.round((r[i] ?? 0) * k * e * 32767), 46 + i * 4); }
  writeFileSync(join(out, name + '.wav'), wav); console.log(`${name}.wav ${(len / SR).toFixed(2)}s`);
});
