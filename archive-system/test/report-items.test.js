import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readWorkbook, startServer, WEEK } from './helpers.js';

// A day is one written report with its files. Tasks and documents written before still read and count.
let s, sara, manager;
const DAY = '2026-11-24';
const report = (detail, id = 'report-0001') => ({ id, kind: 'report', title: 'anything', detail });
const pdf = new TextEncoder().encode('%PDF-1.7\nتقرير');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

before(async () => {
  s = await startServer();
  [sara, manager] = await Promise.all(['sara', 'manager'].map(name => s.signIn(name)));
});
after(() => s.close());

test('a report needs its text, is one per day, and keeps its lines', async () => {
  const empty = await sara.put(`/api/my/entries/${DAY}`, { rev: 0, items: [report('  ')], notes: '', submit: true });
  assert.equal(empty.status, 400);
  const two = await sara.put(`/api/my/entries/${DAY}`, { rev: 0, items: [report('أ'), report('ب', 'report-0002')], notes: '', submit: false });
  assert.equal(two.status, 400);
  assert.equal((await sara.put(`/api/my/entries/${DAY}`, { rev: 0, items: [], notes: '', submit: true })).data.code, 'empty');
  const saved = await sara.put(`/api/my/entries/${DAY}`, { rev: 0, items: [report('زيارة الموقع\nجرد المخزن')], notes: '', submit: false });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const [item] = saved.data.entry.items;
  assert.deepEqual([item.kind, item.title, item.detail, item.category], ['report', 'التقرير اليومي', 'زيارة الموقع\nجرد المخزن', 'تقرير يومي'], 'title and category are the server\'s');
});

test('a file hangs on the report, and the month counts files', async () => {
  const added = await sara.post(`/api/my/entries/${DAY}/files?item=report-0001`, pdf, { 'x-file-name': encodeURIComponent('تقرير.pdf'), 'x-file-sha256': sha(pdf) });
  assert.equal(added.status, 201, JSON.stringify(added.data));
  const { entry } = added.data;
  assert.equal(entry.items[0].files[0].name, 'تقرير.pdf');
  const sent = await sara.put(`/api/my/entries/${DAY}`, { rev: entry.rev, items: [report('زيارة الموقع\nجرد المخزن')], notes: '', submit: true });
  assert.equal(sent.status, 200);
  assert.equal((await manager.post(`/api/entries/${sent.data.entry.id}/approve`, { rev: sent.data.entry.rev })).status, 200);

  const daily = await manager.get(`/api/reports/daily/${DAY}/xlsx`);
  const sheet = readWorkbook(daily.data).find(one => one.name === 'التقارير');
  assert.ok(sheet, 'the sheet of reports is there');
  const row = sheet.rows.find(cells => cells.includes('سارة كريم'));
  assert.ok(row[4].includes('جرد المخزن') && row[4].includes('تقرير.pdf'), 'report text and file name are in Excel');
  const print = await manager.get(`/api/reports/daily/${DAY}/print`);
  assert.ok(new TextDecoder().decode(print.data).includes('جرد المخزن'));

  s.at('2026-11-27T09:00:00Z');
  assert.equal((await (await s.signIn('archivist')).post(`/api/weeks/${WEEK}/archive`, { name: 'المؤرشف', note: '' })).status, 201);
  s.at('2026-12-02T09:00:00Z');
  const month = await (await s.signIn('founder')).get('/api/reports/monthly/2026-11');
  assert.equal(month.status, 200);
  assert.equal(month.data.report.people.find(person => person.name === 'سارة كريم').files, 1);
  assert.equal(month.data.report.totals.files, 1);
  assert.deepEqual(month.data.report.categories.find(row => row.name === 'تقرير يومي'), { name: 'تقرير يومي', count: 1 }, 'reports count under their own category');
  const found = await (await s.signIn('manager')).get(`/api/archive?q=${encodeURIComponent('تقرير يومي')}`);
  assert.ok(found.data.entries.some(entry => entry.day === DAY), 'the archive finds it by its category');
});
