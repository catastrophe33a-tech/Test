// Synthesises every sound effect and mixes them on the storyboard timeline into public/reel-sfx.wav.
import {writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {reel, total} from '../src/reel-data.mjs';

const SR = 44100;
const TAU = Math.PI * 2;
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const make = (sec, fn) => Float32Array.from({length: Math.round(sec * SR)}, (_, i) => fn(i / SR, i / SR / sec));
const lowpass = (buf, cut) => { // cut(p) in Hz
  let y = 0;
  return buf.map((x, i) => (y += (1 - Math.exp((-TAU * cut(i / buf.length)) / SR)) * (x - y)));
};
const phased = (sec, freq, wave, env) => {
  let ph = 0;
  return make(sec, (t, p) => { ph += freq(p, t) / SR; return wave(ph) * env(p, t); });
};
const saw = (x) => 2 * (x % 1) - 1;
const sin = (x) => Math.sin(TAU * x);
const add = (...b) => Float32Array.from({length: Math.max(...b.map((x) => x.length))}, (_, i) => b.reduce((s, x) => s + (x[i] ?? 0), 0));

const fx = {
  type: make(0.05, (t) => noise() * Math.exp(-t * 120) * 0.5),
  tick: make(0.08, (t) => (sin(1800 * t) + noise() * 0.4) * Math.exp(-t * 90) * 0.45),
  hit: add(phased(0.9, (p) => 95 - 55 * Math.min(1, p * 3), sin, (p, t) => Math.exp(-t * 5) * 0.9), make(0.05, (t) => noise() * Math.exp(-t * 90) * 0.4)),
  whoosh: lowpass(make(0.6, (t, p) => noise() * Math.sin(Math.PI * p) ** 2 * 1.3), (p) => 300 + 3500 * Math.sin(Math.PI * p)),
  shutter: add(make(0.14, (t) => noise() * Math.exp(-t * 70) * 0.5), make(0.14, (t) => (t > 0.07 ? noise() * Math.exp(-(t - 0.07) * 80) * 0.4 : 0))),
  scratch: lowpass(make(0.3, (t, p) => noise() * Math.sin(Math.PI * p) * (0.6 + 0.4 * sin(38 * t)) * 0.9), () => 5000),
  drone: lowpass(phased(1.2, (p, t) => 125 + 75 * p * p + 4 * sin(9 * t), (x) => saw(x) * 0.6 + saw(x * 1.013) * 0.5 + saw(x * 2.02) * 0.3, (p) => 0.08 + 0.6 * p * p), (p) => 900 + 2600 * p),
  boom: add(lowpass(make(2.6, (t) => noise() * Math.exp(-t * 1.9) * 2.4), (p) => 2600 * Math.exp(-p * 5) + 90), phased(2.2, (p) => 70 - 38 * p, sin, (p, t) => Math.exp(-t * 2.2)), make(0.06, (t) => noise() * Math.exp(-t * 60))),
  rewind: phased(1.8, (p, t) => 500 + 1900 * p + 260 * sin(17 * t), (x) => sin(x) * 0.28 + noise() * 0.1 + saw(x * 0.5) * 0.12, (p, t) => (0.6 + 0.4 * Math.sign(sin(22 * t))) * Math.min(1, p * 12)),
  rumble: lowpass(make(2.6, (t, p) => noise() * (1 + 0.5 * sin(13 * t)) * Math.sin(Math.PI * p) * 3), () => 110),
};

const mix = new Float32Array(Math.ceil(total * SR));
// Low tension bed, silent around the strike, the hook and the rewind
const quiet = new Set(['strike', 'why', 'rewind', 'missing']);
for (const l of reel) {
  if (quiet.has(l.id)) continue;
  const from = Math.round(l.t * SR);
  const n = Math.round(l.d * SR);
  for (let i = 0; i < n && from + i < mix.length; i++) {
    const t = (from + i) / SR;
    const edge = Math.min(1, i / 2000, (n - i) / 2000);
    const pulse = Math.exp(-((t * 1.5) % 1) * 6);
    mix[from + i] += edge * (0.07 * sin(55 * t) + 0.05 * sin(82.4 * t) + 0.16 * sin(55 * t) * pulse);
  }
}
for (const l of reel) for (const [name, at] of l.sfx) {
  const from = Math.round((l.t + at) * SR);
  fx[name].forEach((v, i) => { if (from + i < mix.length) mix[from + i] += v * 0.75; });
}
const wav = Buffer.alloc(44 + mix.length * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + mix.length * 2, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(mix.length * 2, 40);
mix.forEach((v, i) => wav.writeInt16LE(Math.round(Math.tanh(v) * 32000), 44 + i * 2));
mkdirSync(join(import.meta.dirname, '../public'), {recursive: true});
writeFileSync(join(import.meta.dirname, '../public/reel-sfx.wav'), wav);
console.log(`reel-sfx.wav ${total.toFixed(1)}s`);
