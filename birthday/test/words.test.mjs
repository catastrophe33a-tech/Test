// Run with: node --test "birthday/test/*.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const Words = new Function(fs.readFileSync(new URL('../src/words.js', import.meta.url), 'utf8') + ';return Words')();
const en = Words('en'), ar = Words('ar');
const day = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
// without the invisible direction marks and unbreakable spaces, and without the comma that only some browsers put after an English weekday
const plain = (s) => s.replace(/[\u2066-\u2069\u200f\u200e\u061c]/g, '').replace(/\u00a0/g, ' ').replace(/day, (?=\d)/g, 'day ');
const is = (got, wanted) => assert.equal(plain(got), wanted);

test('the title uses the name, or works without one', () => {
  is(en.wish('Sara'), 'Make a wish, Sara'); is(en.wish(''), 'Make a wish');
  is(ar.greeting('سارة'), 'كل عام وأنت بخير يا سارة'); is(ar.greeting(''), 'كل عام وأنت بخير');
});

test('short weekdays are short in both languages', () => {
  assert.equal([1, 2, 3].map((i) => en.weekday(i, 'short')).join(' '), 'Mon Tue Wed');
  assert.equal([6, 0, 1, 2, 3, 4, 5].map((i) => ar.weekday(i, 'short')).join(' '), 'سبت أحد اثنين ثلاثاء أربعاء خميس جمعة');
});

test('an Arabic name never ends up on another line than the word that calls it', () => {
  for (const text of [ar.wish('سارة'), ar.greeting('سارة')]) assert.match(text, /يا\u00a0\u2068سارة/);
});

test('the birthday line fits today, a coming day and a past day', () => {
  const on = (days, age = 25) => ({ date: day('2026-12-26'), age, days });
  is(en.when('Sara', on(0)), 'Sara is 25 today.');
  is(en.when('Sara', on(2)), 'Sara turns 25 on Saturday 26 December.');
  is(en.when('', on(-3)), 'Turned 25 on Saturday 26 December.');
  is(en.when('Sara', on(2, null)), 'The birthday is on Saturday 26 December.');
  is(ar.when('سارة', on(0)), 'اليوم تكتمل ٢٥ عاماً.');
  is(ar.when('سارة', on(2)), 'تكتمل ٢٥ عاماً يوم السبت، ٢٦ كانون الأول.');
  is(ar.when('سارة', on(-3, 1)), 'اكتمل عام واحد يوم السبت، ٢٦ كانون الأول.');
  is(ar.when('سارة', on(-3, 8)), 'اكتملت ٨ أعوام يوم السبت، ٢٦ كانون الأول.');
  is(ar.when('سارة', on(-3, null)), 'كان عيد الميلاد يوم السبت، ٢٦ كانون الأول.');
});

test('Arabic counts change the noun', () => {
  is(ar.lived(1), 'يوم واحد حتى اليوم'); is(ar.lived(2), 'يومان حتى اليوم'); is(ar.lived(7), '٧ أيام حتى اليوم');
  is(ar.lived(9855), '٩٬٨٥٥ يوماً حتى اليوم'); is(ar.lived(10000), '١٠٬٠٠٠ يوم حتى اليوم');
  is(ar.inDays(0), 'اليوم'); is(ar.inDays(1), 'غداً'); is(ar.inDays(2), 'بعد يومين'); is(ar.inDays(8), 'بعد ٨ أيام'); is(ar.inDays(219), 'بعد ٢١٩ يوماً');
  is(ar.fullMoons(334), 'ومنذ ذلك المساء اكتمل البدر ٣٣٤ مرة.'); is(ar.fullMoons(2), 'ومنذ ذلك المساء اكتمل البدر مرتين.');
});

test('English counts use one and many', () => {
  is(en.lived(0), 'The very first day'); is(en.lived(1), '1 day so far'); is(en.lived(9855), '9,855 days so far');
  is(en.inDays(1), 'Tomorrow'); is(en.inDays(219), 'In 219 days'); is(en.fullMoons(1), 'There has been one full moon since.');
});

test('the weekday line fits a baby, a child and an adult', () => {
  is(en.again({ weekday: 2, birthdays: 0, same: 0, next: 3 }), 'The first birthday will be a Wednesday.');
  is(en.again({ weekday: 2, birthdays: 3, same: 0 }), 'Each number is a birthday, above the day it fell on. None has been on a Tuesday again yet.');
  is(en.again({ weekday: 2, birthdays: 8, same: 1 }), 'Each number is a birthday, above the day it fell on. One was on a Tuesday again.');
  is(en.again({ weekday: 2, birthdays: 26, same: 3 }), 'Each number is a birthday, above the day it fell on. Three were on a Tuesday again.');
  is(ar.again({ weekday: 2, birthdays: 26, same: 3 }), 'كل رقم هو عيد ميلاد، فوق اليوم الذي صادفه. صادف يوم الثلاثاء من جديد ٣ مرات.');
  is(ar.again({ weekday: 2, birthdays: 8, same: 1 }), 'كل رقم هو عيد ميلاد، فوق اليوم الذي صادفه. صادف يوم الثلاثاء من جديد مرة واحدة.');
});

test('a day in the field is named by its number, date and age', () => {
  is(en.which({ n: 0, date: day('2000-01-01'), age: 0 }), 'The first day: Saturday 1 January 2000');
  is(en.which({ n: 3361, date: day('2009-03-15'), age: 9 }), 'Day 3,361: Sunday 15 March 2009, aged 9');
  is(en.which({ n: 366, date: day('2001-01-01'), age: 1, birthday: true }), 'Day 366: Monday 1 January 2001, birthday number 1');
  is(ar.which({ n: 3361, date: day('2009-03-15'), age: 9 }), 'اليوم ٣٬٣٦١: الأحد، ١٥ آذار ٢٠٠٩، العمر ٩ أعوام');
});

test('the Hijri date is right in both languages', () => {
  // 1 January 2000 was 24 Ramadan 1420 in the Umm al-Qura calendar
  assert.match(plain(en.hijri(day('2000-01-01'))), /^In the Hijri calendar it was .*24.*1420.*\.$/);
  assert.match(plain(ar.hijri(day('2000-01-01'))), /^والتاريخ الهجري .*٢٤ رمضان.*١٤٢٠.*\.$/);
});

test('milestones read as sentences', () => {
  is(en.milestone({ kind: 'birthday', n: 27 }), 'Birthday number 27'); is(en.milestone({ kind: 'birthday', n: null }), 'The next birthday');
  is(en.milestone({ kind: 'weekday', n: 28 }, 2), 'Birthday number 28, a Tuesday again');
  is(ar.milestone({ kind: 'thousand', n: 10000 }), 'اكتمال ١٠٬٠٠٠ يوم'); is(ar.milestone({ kind: 'billion', n: 1 }), 'اكتمال مليار ثانية');
  is(ar.milestone({ kind: 'weekday', n: 28 }, 2), 'عيد الميلاد رقم ٢٨، يوم الثلاثاء من جديد');
});

test('date problems are explained', () => {
  is(en.problem({ kind: 'tooLong', y: 2001, m: 2, days: 28 }), 'February 2001 has only 28 days.');
  is(en.problem({ kind: 'tooLong', y: null, m: 4, days: 30 }), 'April has only 30 days.');
  is(ar.problem({ kind: 'tooLong', y: 2001, m: 2, days: 28 }), 'شباط ٢٠٠١ فيه ٢٨ يوماً فقط.');
  for (const kind of ['pickBoth', 'badYear', 'future']) for (const w of [en, ar]) assert.ok(w.problem({ kind }).length > 10);
});

test('a card that could not be saved says why and what to do', () => {
  const en = Words('en'), ar = Words('ar');
  assert.match(en.notSaved('conflict'), /changed .* same time.*Press save again/);
  for (const code of ['not_writer', 'not_granted', 'not_declared', 'consent_required']) assert.match(en.notSaved(code), /Only the owner/);
  for (const code of ['capability_disabled', 'capability_removed']) assert.match(en.notSaved(code), /while the page is public/);
  for (const code of ['upstream_error', 'rate_limited', undefined]) assert.match(en.notSaved(code), /Try again/);
  for (const code of ['conflict', 'not_writer', 'capability_disabled', undefined]) assert.match(ar.notSaved(code), /^[^A-Za-z]+$/);
  assert.equal(new Set(['conflict', 'not_writer', 'capability_disabled', undefined].map(ar.notSaved)).size, 4);
});
