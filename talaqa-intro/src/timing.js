// كل التوقيتات هنا، بالثواني الحقيقية للفيديو.
import { smooth, lerp } from './rng.js';
export const FPS = 30;
export const T = {
  sketch: [-0.25, 0.75],   // تخطيط القلم
  letters: 0.4, stagger: 0.13, land: 0.27, // نزول الحروف
  impact: 1.95,            // أول اختراق
  slow: 0.5,               // مدة السلو موشن
  slowRate: 0.1,
  hatch: [3.45, 4.35],     // تظليل القلم بعد التطشير
  end: 5,
};
export const V = 8;        // سرعة الطلقة (وحدة = ارتفاع الحرف)
export const rate = (t) => {
  const a = smooth(T.impact - 0.02, T.impact + 0.03, t), b = smooth(T.impact + T.slow, T.impact + T.slow + 0.12, t);
  return lerp(1, T.slowRate, a * (1 - b));
};
// ساعة المشهد: صفر عند أول اختراق
const DT = 1 / 2400, table = [0];
for (let i = 0; i < 7 / DT; i++) table.push(table[i] + rate((i + 0.5) * DT) * DT);
const at = (t) => { const k = Math.max(0, t) / DT, i = Math.min(table.length - 2, Math.floor(k)); return lerp(table[i], table[i + 1], k - i); };
const s0 = at(T.impact);
export const sim = (t) => at(t) - s0;
export const realOf = (s) => { let a = 0, b = 6.9; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; sim(m) < s ? (a = m) : (b = m); } return a; };
