import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, isDay, isFriday, isMonth, localNow, monthOf, weekDays, weeksOf, weekStart } from '../public/js/dates.js';

test('the week starts on Saturday and ends on Thursday', () => {
  assert.equal(weekStart('2026-11-26'), '2026-11-21');
  assert.equal(weekStart('2026-11-21'), '2026-11-21');
  assert.equal(weekStart('2026-11-27'), '2026-11-21');
  assert.deepEqual(weekDays('2026-11-23'), ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']);
  assert.equal(isFriday('2026-11-27'), true);
  assert.equal(isFriday('2026-11-26'), false);
});

test('a week belongs to the month of its Thursday', () => {
  assert.equal(monthOf('2026-11-28'), '2026-12');
  assert.equal(monthOf('2026-11-21'), '2026-11');
  assert.deepEqual(weeksOf('2026-12'), ['2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26']);
  assert.deepEqual(weeksOf('2027-02'), ['2027-01-30', '2027-02-06', '2027-02-13', '2027-02-20']);
});

test('the day changes at local midnight, not UTC', () => {
  assert.deepEqual(localNow(Date.parse('2026-12-24T20:59:00Z'), 'Asia/Baghdad'), { day: '2026-12-24', hour: 23 });
  assert.deepEqual(localNow(Date.parse('2026-12-24T21:30:00Z'), 'Asia/Baghdad'), { day: '2026-12-25', hour: 0 });
  assert.deepEqual(localNow(Date.parse('2026-12-24T21:30:00Z'), 'UTC'), { day: '2026-12-24', hour: 21 });
});

test('day arithmetic and checks', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  for (const bad of ['2026-02-30', '2026-13-01', '26-1-1', '', null, '2026-11-26T00:00']) assert.equal(isDay(bad), false, String(bad));
  assert.equal(isDay('2026-11-26'), true);
  assert.equal(isMonth('2026-11'), true);
  assert.equal(isMonth('2026-13'), false);
});
