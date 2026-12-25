import test from 'node:test';
import assert from 'node:assert/strict';
import { readWorkbook } from './helpers.js';
import { workbook } from '../src/xlsx.js';

test('text stays text, numbers stay numbers, sheets run right to left', () => {
  const bytes = workbook([
    { name: 'الملخص', widths: [30, 12, 12], rows: [[{ v: 'عنوان', s: 'title' }], [{ v: 'الفريق', s: 'head' }, { v: 'العدد', s: 'head' }], ['=1+1', 12, { v: 0.75, s: 'percent' }], ['<b>&"\'', null, 'سطر\nثانٍ']] },
    { name: 'اسم طويل جداً / فيه [رموز] غير مسموحة في Excel', widths: [], rows: [] },
    { name: 'الملخص', widths: [10], rows: [['مكرر\u0000\u000b']] }
  ]);
  const [first, second, third] = readWorkbook(bytes);
  assert.equal(first.rtl, true);
  assert.equal(first.rows[2][0], '=1+1');
  assert.equal(first.types[2][0], 's');
  assert.equal(first.rows[2][1], 12);
  assert.equal(first.types[2][1], 'n');
  assert.equal(first.rows[2][2], 0.75);
  assert.match(first.formats[2][2], /0%/);
  assert.equal(first.rows[3][0], '<b>&"\'');
  assert.equal(first.rows[3][2], 'سطر\nثانٍ');
  assert.ok(second.name.length <= 31 && !/[[\]/\\*?:]/.test(second.name));
  assert.notEqual(third.name, first.name);
  assert.equal(third.rows[0][0].trim(), 'مكرر');
});
