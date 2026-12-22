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
import {writeFileSync} from 'node:fs';
for (const n of ['drone','boom','rewind','rumble','hit','tick']) { const b=fx[n]; const w=Buffer.alloc(44+b.length*2); w.write('RIFF',0);w.writeUInt32LE(36+b.length*2,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(SR,24);w.writeUInt32LE(SR*2,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(b.length*2,40); b.forEach((v,i)=>w.writeInt16LE(Math.round(Math.tanh(v)*32000),44+i*2)); writeFileSync(process.argv[2]+'/'+n+'.wav',w);}
