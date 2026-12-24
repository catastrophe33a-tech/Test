// Run with: node --test "birthday/test/*.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => { try { return fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'); } catch { return ''; } };
const { Days, Card } = new Function(read('days.js') + read('card.js') + ';return { Days, Card }')();
const day = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
const iso = (x) => [x.y, String(x.m).padStart(2, '0'), String(x.d).padStart(2, '0')].join('-');
const today = day('2026-12-24');

test('weekday matches known dates', () => {
  assert.equal(Days.weekday(day('2000-01-01')), 6);
  assert.equal(Days.weekday(day('1969-07-20')), 0);
  assert.equal(Days.weekday(day('2026-12-24')), 4);
});

test('a real date is accepted and an impossible one is not', () => {
  assert.equal(Days.valid(day('2000-02-29'), today), true);
  assert.equal(Days.valid(day('2001-02-29'), today), false);
  assert.equal(Days.valid(day('2000-04-31'), today), false);
  assert.equal(Days.valid(day('2000-13-01'), today), false);
});

test('a birth date in the future or before 1900 is refused', () => {
  assert.equal(Days.valid(day('2026-12-25'), today), false);
  assert.equal(Days.valid(day('2026-12-24'), today), true);
  assert.equal(Days.valid(day('1899-12-31'), today), false);
});

test('29 February without a year is a real birthday', () => {
  assert.equal(Days.valid({ y: null, m: 2, d: 29 }, today), true);
  assert.equal(Days.valid({ y: null, m: 2, d: 30 }, today), false);
});

test('days lived counts leap days', () => {
  assert.equal(Days.lived(day('2000-01-01'), day('2001-01-01')), 366);
  assert.equal(Days.lived(day('2026-12-24'), today), 0);
  assert.equal(Days.lived(day('2000-03-14'), today), 9781);
});

test('the next birthday is today when today is the day', () => {
  const n = Days.next(day('2000-12-24'), today);
  assert.deepEqual([iso(n.date), n.age, n.days], ['2026-12-24', 26, 0]);
});

test('the next birthday moves to next year once it has passed', () => {
  const n = Days.next(day('2000-12-23'), today);
  assert.deepEqual([iso(n.date), n.age, n.days], ['2027-12-23', 27, 364]);
});

test('a 29 February birthday uses 28 February in other years', () => {
  assert.equal(iso(Days.next(day('2004-02-29'), today).date), '2027-02-28');
  assert.equal(iso(Days.next(day('2004-02-29'), day('2028-01-05')).date), '2028-02-29');
});

test('without a year there is a next birthday but no age', () => {
  const n = Days.next({ y: null, m: 1, d: 3 }, today);
  assert.deepEqual([iso(n.date), n.age, n.days], ['2027-01-03', null, 10]);
});

test('the cake shows the coming age shortly before the birthday', () => {
  const c = Days.celebrated(day('2000-01-03'), today);
  assert.deepEqual([c.age, c.days], [27, 10]);
});

test('the cake keeps the new age after the birthday has passed', () => {
  const c = Days.celebrated(day('2000-12-20'), today);
  assert.deepEqual([c.age, c.days], [26, -4]);
});

test('a newborn gets a first birthday, not a zero', () => {
  assert.equal(Days.celebrated(day('2026-12-20'), today).age, 1);
});

test('a baby born today has the first birthday in a year', () => {
  const n = Days.next(today, today);
  assert.deepEqual([iso(n.date), n.age, n.days], ['2027-12-24', 1, 365]);
});

test('each birthday has its age, weekday and distance from the first day', () => {
  const list = Days.birthdays(day('2000-03-14'), today);
  assert.equal(list.length, 27);
  assert.deepEqual(list[0], { age: 0, day: 0, weekday: 2 });
  assert.deepEqual(list[7], { age: 7, day: 2556, weekday: 3 });
  assert.deepEqual(list.filter((x) => x.weekday === 2).map((x) => x.age), [0, 6, 17, 23]);
});

test('someone born on 29 February has a birthday on the 28th in other years', () => {
  const list = Days.birthdays(day('2004-02-29'), today);
  assert.equal(list[1].day, 365);
  assert.equal(list[4].day, 1461);
});

test('a day can be found by counting from the first one', () => {
  assert.equal(iso(Days.after(day('2000-03-14'), 0)), '2000-03-14');
  assert.equal(iso(Days.after(day('2000-03-14'), 9999)), '2027-07-30');
});

test('milestones come in date order and never in the past', () => {
  const list = Days.milestones(day('2000-03-14'), today);
  assert.ok(list.every((x) => x.days >= 0));
  assert.deepEqual(list.map((x) => x.days), list.map((x) => x.days).toSorted((a, b) => a - b));
});

test('the 10,000th day is counted from the day of birth', () => {
  const t = Days.milestones(day('2000-03-14'), today).find((x) => x.kind === 'thousand');
  assert.deepEqual([t.n, iso(t.date), t.days], [10000, '2027-07-31', 219]);
});

test('a billion seconds is 11,574 days', () => {
  const t = Days.milestones(day('2000-03-14'), today).find((x) => x.kind === 'billion');
  assert.deepEqual([t.n, iso(t.date)], [1, '2031-11-21']);
});

test('after one billion seconds the next goal is two', () => {
  assert.equal(Days.milestones(day('1980-05-05'), today).find((x) => x.kind === 'billion').n, 2);
});

test('the next birthday on the same weekday as the birth', () => {
  const t = Days.milestones(day('2000-03-14'), today).find((x) => x.kind === 'weekday');
  assert.equal(Days.weekday(t.date), 2);
  assert.deepEqual([iso(t.date), t.n], ['2028-03-14', 28]);
});

// Phase times from published almanacs (UTC): new 2000-01-06 18:14, full 2000-01-21 04:40,
// first quarter 2025-01-06 23:56, full 2025-01-13 22:27, last quarter 2025-01-21 20:31
test('the moon is dark at new moon and bright at full moon', () => {
  assert.ok(Days.moon(day('2000-01-06')).lit < 0.01);
  assert.ok(Days.moon(day('2000-01-21')).lit > 0.98);
  assert.ok(Days.moon(day('2025-01-13')).lit > 0.995);
});

test('quarter moons are half lit and lean the right way', () => {
  const first = Days.moon(day('2025-01-06')), last = Days.moon(day('2025-01-21'));
  assert.ok(Math.abs(first.lit - 0.5) < 0.04 && first.waxing);
  assert.ok(Math.abs(last.lit - 0.5) < 0.04 && !last.waxing);
  assert.deepEqual([first.phase, last.phase], [2, 6]);
});

test('phase names cover crescent and gibbous moons', () => {
  assert.equal(Days.moon(day('2025-01-02')).phase, 1);
  assert.equal(Days.moon(day('2025-01-10')).phase, 3);
  assert.equal(Days.moon(day('2025-01-17')).phase, 5);
  assert.equal(Days.moon(day('2025-01-26')).phase, 7);
});

test('2023 had thirteen full moons', () => {
  assert.equal(Days.fullMoons(day('2023-01-01'), day('2023-12-31')), 13);
  assert.equal(Days.fullMoons(day('2024-12-01'), day('2025-01-31')), 2);
});

const full = { name: 'سارة', date: day('2000-03-14'), message: 'كل عام وأنت بخير 🎂\nمن القلب', from: 'Mustafa', cake: 'chocolate', lang: 'ar' };

test('a card survives the trip through a link', () => {
  assert.deepEqual(Card.decode(Card.encode(full), today), full);
});

test('a link holds only characters that chat apps keep, and ends in a letter or digit', () => {
  assert.match(Card.encode(full), /^[A-Za-z0-9_-]*[A-Za-z0-9]$/);
});

test('a card without a year keeps the year private', () => {
  const c = Card.decode(Card.encode({ ...full, date: { y: null, m: 3, d: 14 } }), today);
  assert.deepEqual(c.date, { y: null, m: 3, d: 14 });
});

test('a cut or damaged link is reported, not guessed', () => {
  const s = Card.encode(full);
  assert.equal(Card.decode(s.slice(0, -9), today), null);
  assert.equal(Card.decode('hello', today), null);
  assert.equal(Card.decode('', today), null);
});

test('unknown cakes, impossible dates and wrong types fall back safely', () => {
  const c = Card.clean({ name: 7, date: { y: 2001, m: 2, d: 30 }, message: null, cake: '<img>', lang: 'xx' }, today);
  assert.deepEqual(c, { name: '', date: null, message: '', from: '', cake: 'pistachio', lang: 'en' });
});

test('long text is cut to the limits of the form', () => {
  const c = Card.clean({ name: 'a'.repeat(99), message: 'b'.repeat(999), from: 'c'.repeat(99) }, today);
  assert.deepEqual([c.name.length, c.message.length, c.from.length], [Card.max.name, Card.max.message, Card.max.from]);
});

test('hidden direction marks and control characters are removed from names', () => {
  assert.equal(Card.clean({ name: ' \u202eSara\u0007 ' }, today).name, 'Sara');
});

test('the form accepts a date with or without a year, in either kind of digits', () => {
  assert.deepEqual(Card.readDate('14', '3', '2000', today), { date: day('2000-03-14') });
  assert.deepEqual(Card.readDate('14', '3', '٢٠٠٠', today), { date: day('2000-03-14') });
  assert.deepEqual(Card.readDate('14', '3', '۲۰۰۰', today), { date: day('2000-03-14') });
  assert.deepEqual(Card.readDate('14', '3', ' ', today), { date: { y: null, m: 3, d: 14 } });
  assert.deepEqual(Card.readDate('', '', '', today), { date: null });
});

test('the form says what is wrong with a date, and where', () => {
  assert.deepEqual(Card.readDate('14', '', '', today), { date: null, problem: { kind: 'pickBoth', at: ['m'] } });
  assert.deepEqual(Card.readDate('', '', '2000', today), { date: null, problem: { kind: 'pickBoth', at: ['d', 'm'] } });
  assert.deepEqual(Card.readDate('29', '2', '2001', today), { date: null, problem: { kind: 'tooLong', y: 2001, m: 2, days: 28, at: ['d'] } });
  assert.deepEqual(Card.readDate('31', '4', '', today), { date: null, problem: { kind: 'tooLong', y: null, m: 4, days: 30, at: ['d'] } });
  for (const y of ['99', '1899', 'abcd', '20 00']) assert.deepEqual(Card.readDate('14', '3', y, today), { date: null, problem: { kind: 'badYear', at: ['y'] } });
  assert.deepEqual(Card.readDate('25', '12', '2026', today), { date: null, problem: { kind: 'future', at: ['y'] } });
  assert.deepEqual(Card.readDate('1', '1', '2030', today), { date: null, problem: { kind: 'future', at: ['y'] } });
});

test('a card counts as filled in once it says something about somebody, not when only the cake or the language changed', () => {
  assert.equal(Card.filled(Card.clean({ lang: 'ar', cake: 'orange' }, today)), false);
  for (const one of [{ name: 'Sara' }, { date: day('2000-03-14') }, { message: 'Hello' }, { from: 'Omar' }]) assert.equal(Card.filled(Card.clean(one, today)), true);
});
