import test from 'node:test';
import assert from 'node:assert/strict';
import {layout, toFrames, captionChunks, speakSeconds} from '../shared/timeline.mjs';
import {formatNumber, toArabicDigits, toLatinDigits, splitBidi, tokenizeEmphasis, lintArabic, localizeDigits} from '../shared/arabic.mjs';

test('layout: transitions overlap neighbouring scenes', () => {
  const scenes = [{id: 'a', duration: 3}, {id: 'b', duration: 4, transition: {type: 'fade', duration: 0.5}}, {id: 'c', duration: 2, transition: {type: 'cut'}}];
  const tl = layout(scenes, 30);
  assert.equal(tl.total, 90 + 120 - 15 + 60);
  assert.equal(tl.scenes[1].from, 75);
  assert.equal(tl.scenes[2].from, 195);
  assert.equal(tl.scenes[0].transitionIn, 0);
});

test('toFrames rounds to whole frames, minimum 1', () => {
  assert.equal(toFrames(1.0167, 30), 31);
  assert.equal(toFrames(0, 30), 1);
});

test('Arabic-Indic digits and separators', () => {
  assert.equal(toArabicDigits('2025: 12%'), '٢٠٢٥: ١٢٪');
  assert.equal(toLatinDigits('٢٠٢٥'), '2025');
  assert.match(formatNumber(12500.5, {decimals: 1}), /^١٢[٬,]?٥٠٠٫٥$/);
  assert.equal(formatNumber(12500, {digits: 'latn'}), '12,500');
  assert.equal(localizeDigits('عام 2025', 'latn'), 'عام 2025');
});

test('bidi split isolates Latin runs inside Arabic', () => {
  const runs = splitBidi('بحسب IMF Article IV لعام ٢٠٢٤');
  assert.deepEqual(runs.filter((r) => r.latin).map((r) => r.text), ['IMF Article IV']);
});

test('emphasis markers, including before Arabic punctuation', () => {
  assert.deepEqual(tokenizeEmphasis('من أين *المال*؟').map((w) => [w.text, w.emphasis]), [['من', false], ['أين', false], ['المال؟', true]]);
  assert.deepEqual(tokenizeEmphasis('*مجلس النواب* يصوّت').map((w) => w.emphasis), [true, true, false]);
});

test('Arabic lint flags Latin punctuation and long copy', () => {
  assert.ok(lintArabic('ما هو الرقم?').some((x) => x.includes('Latin punctuation')));
  assert.ok(lintArabic('كلمة '.repeat(20)).some((x) => x.includes('words')));
  assert.deepEqual(lintArabic('من يحكم العراق؟'), []);
});

test('captions spread VO at the brand speaking rate', () => {
  const c = captionChunks('واحد اثنان ثلاثة أربعة خمسة ستة سبعة [[c1]]', {wps: 2, maxWords: 6, offset: 1});
  assert.equal(c.length, 2);
  assert.equal(c[0].start, 1);
  assert.equal(c[1].text, 'سبعة');
  assert.equal(speakSeconds('a b c d [[c2]]', 2), 2);
});
