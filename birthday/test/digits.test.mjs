// Run with: node --test "birthday/test/*.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const Digits = new Function(fs.readFileSync(new URL('../src/digits.js', import.meta.url), 'utf8') + ';return Digits')();
const { bevel, ...digits } = Digits;

// The front of a number candle is its outline pulled in by the rounded edge, the same way scene.js does it.
function front(loops) {
  return loops.map((l) => {
    const n = l.length / 2, at = (i) => [l[((i + n) % n) * 2], l[((i + n) % n) * 2 + 1]];
    const edge = (i) => { const [a, b] = [at(i), at(i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; };
    return Array.from({ length: n }, (_, i) => { const a = edge(i - 1), b = edge(i), k = bevel / Math.max(1 + a[0] * b[0] + a[1] * b[1], .25); return [at(i)[0] - (a[0] + b[0]) * k, at(i)[1] - (a[1] + b[1]) * k]; });
  });
}
const area = (points) => points.reduce((s, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return s + x * v - u * y; }, 0) / 2;

test('there is a candle for every Latin and Arabic digit', () => assert.equal(Object.keys(digits).sort().join(''), '0123456789٠١٢٣٤٥٦٧٨٩'));

test('the front of every number candle is filled once, with no gap, fold or spill', () => {
  for (const [name, digit] of Object.entries(digits)) {
    const loops = front(digit.loops), points = loops.flat(), wanted = -loops.reduce((s, l) => s + area(l), 0); let filled = 0, folded = 0;
    for (let t = 0; t < digit.tris.length; t += 3) { const a = area(digit.tris.slice(t, t + 3).map((i) => points[i])); filled += Math.abs(a); if (a < 0) folded -= a; }
    assert.ok(Math.abs(filled - wanted) < .002 && folded < .001, `${name}: filled ${filled.toFixed(4)} of ${wanted.toFixed(4)}, folded ${folded.toFixed(4)}`);
  }
});
