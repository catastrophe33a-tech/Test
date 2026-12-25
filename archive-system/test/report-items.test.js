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

test('in the evening, whoever has not sent today\'s report gets one reminder', async () => {
  const { runJobs } = await import('../src/jobs.js');
  const day = '2026-11-30'; // a Monday of an open week; ali sends, noor keeps a draft, sara sends nothing
  s.at(`${day}T09:00:00Z`);
  const [ali, noor] = await Promise.all(['ali', 'noor'].map(name => s.signIn(name)));
  assert.equal((await ali.put(`/api/my/entries/${day}`, { rev: 0, items: [report('تم')], notes: '', submit: true })).status, 200);
  assert.equal((await noor.put(`/api/my/entries/${day}`, { rev: 0, items: [report('مسودة')], notes: '', submit: false })).status, 200);
  const env = s.env;
  const evening = at => runJobs(env, Date.parse(at));
  const done = [];
  for (const hour of ['14:00', '14:20', '14:40', '15:00', '15:20', '15:40', '16:00', '16:20', '16:40']) done.push(...await evening(`${day}T${hour}:00Z`));
  assert.ok(!done.includes(`evening:${day}`), 'not before 8 in the evening');
  for (let i = 0; i < 6; i++) done.push(...await evening(`${day}T17:${String(10 + i).padStart(2, '0')}:00Z`));
  assert.ok(done.includes(`evening:${day}`), JSON.stringify(done));
  const { results } = await s.db.prepare("SELECT u.username FROM notifications n JOIN users u ON u.id = n.user_id WHERE n.link = ? ORDER BY 1").bind(`day-${day}`).all();
  assert.deepEqual(results.map(row => row.username), ['noor', 'sara']);
  for (let i = 0; i < 4; i++) await evening(`${day}T18:${String(10 + i).padStart(2, '0')}:00Z`);
  assert.equal((await s.db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE link = ?').bind(`day-${day}`).first()).n, 2, 'once a day');
});
