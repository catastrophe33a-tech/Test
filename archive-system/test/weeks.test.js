import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { item, readWorkbook, register, startServer, THURSDAY, WEEK } from './helpers.js';

let s, sara, ali, noor, manager, archivist, founder;
const d = n => `2026-11-${n}`;
before(async () => {
  s = await startServer();
  [sara, ali, noor, manager, archivist, founder] = await Promise.all(['sara', 'ali', 'noor', 'manager', 'archivist', 'founder'].map(name => s.signIn(name)));
});
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

const archive = (body = {}) => archivist.post(`/api/weeks/${WEEK}/archive`, { name: 'أمين الأرشيف', note: '', ...body });
const filesOf = async (who, path) => (await who.get(`/api/reports/${path}`)).data.files;

test('a week cannot be archived before Thursday or while an entry waits', async () => {
  s.at('2026-11-25T09:00:00Z');
  assert.equal((await archive()).data.code, 'too_early');
  s.at(THURSDAY);
  for (const day of [21, 22, 23, 24, 25, 26]) await register(sara, manager, d(day));
  for (const day of [21, 22, 23, 24, 25]) await register(noor, manager, d(day));
  await register(ali, manager, d(21), 'draft');
  const entry = await register(noor, manager, d(26), 'pending');
  assert.equal((await archive()).data.code, 'pending');
  await manager.post(`/api/entries/${entry.id}/approve`, { rev: entry.rev });
});

test('the reason for a missing day is written only where a day is missing', async () => {
  const put = body => archivist.put(`/api/weeks/${WEEK}/missing`, body);
  assert.equal((await put({ userId: 2, day: d(22), reason: 'إجازة مرضية' })).status, 200);
  assert.equal((await put({ userId: 1, day: d(22), reason: 'x' })).status, 409);
  assert.equal((await put({ userId: 2, day: '2026-11-28', reason: 'x' })).status, 400);
  const { report } = (await archivist.get(`/api/reports/weekly/${WEEK}`)).data;
  assert.equal(report.missing.find(row => row.day === d(22)).reason, 'إجازة مرضية');
  assert.equal(report.missing.find(row => row.day === d(23)).reason, '');
});

test('a reminder reaches only people with missing days, once', async () => {
  assert.deepEqual((await archivist.post(`/api/weeks/${WEEK}/remind`, {})).data, { sent: 1 });
  assert.deepEqual((await archivist.post(`/api/weeks/${WEEK}/remind`, {})).data, { sent: 0 });
  assert.equal((await ali.get('/api/me')).data.unread, 1);
  const [note] = (await ali.get('/api/notifications')).data.notifications;
  assert.equal(note.link, `week-${WEEK}`);
  assert.equal((await sara.get('/api/notifications')).data.notifications.some(n => n.link === `week-${WEEK}`), false);
});

test('archiving locks the week and stores two files', async () => {
  const done = await archive({ note: 'أسبوع مكتمل عدا علي' });
  assert.equal(done.status, 201, JSON.stringify(done.data));
  assert.equal((await archive()).data.code, 'week_archived');
  const files = await filesOf(founder, `weekly/${WEEK}`);
  assert.deepEqual(files.map(file => [file.revision, file.format]).sort(), [[1, 'html'], [1, 'xlsx']]);
  const { report } = (await founder.get(`/api/reports/weekly/${WEEK}`)).data;
  assert.equal(report.archive.archivist, 'أمين الأرشيف');
  const book = await founder.get(`/api/report-files/${files.find(file => file.format === 'xlsx').id}`);
  const [summary] = readWorkbook(book.data);
  assert.ok(summary.rows.flat().includes('أمين الأرشيف'));

  const late = await ali.put(`/api/my/entries/${d(24)}`, { rev: 0, items: [item('متأخر')], notes: '', submit: true });
  assert.equal(late.data.code, 'week_archived');
  assert.equal((await archivist.put(`/api/weeks/${WEEK}/missing`, { userId: 2, day: d(23), reason: 'x' })).status, 409);
  await assert.rejects(s.db.prepare('DELETE FROM weeks').run(), /reopened/);
  await assert.rejects(s.db.prepare(`INSERT INTO entries (user_id, team_id, day, week, status, op, created_at, updated_at)
    VALUES (2, 1, '2026-11-24', '${WEEK}', 'draft', 'x', 0, 0)`).run(), /week_archived/);
});

test('an archived week keeps its people and numbers when accounts change later', async () => {
  const before = (await founder.get(`/api/reports/weekly/${WEEK}`)).data.report;
  await s.db.batch([
    s.db.prepare("UPDATE teams SET name = 'اسم جديد', expected_days = '0' WHERE id = 1"),
    s.db.prepare("UPDATE users SET name = 'اسم آخر', team_id = 2 WHERE id = 2")
  ]);
  const after = (await founder.get(`/api/reports/weekly/${WEEK}`)).data.report;
  assert.deepEqual(after.totals, before.totals);
  assert.deepEqual(after.teams, before.teams);
  assert.deepEqual(after.people, before.people);
});

test('a correction after archiving adds a second revision and keeps the first', async () => {
  const first = await filesOf(manager, `weekly/${WEEK}`);
  const { report } = (await manager.get(`/api/reports/weekly/${WEEK}`)).data;
  const entry = report.entries.find(({ user, day }) => user === 'سارة كريم' && day === d(22));
  const full = (await manager.get(`/api/entries/${entry.id}`)).data.entry;
  const response = await manager.post(`/api/entries/${entry.id}/correct`, { rev: full.rev, notes: '', items: [{ ...full.items[0], title: 'بعد التصحيح' }], reason: 'خطأ في الاسم' });
  assert.equal(response.status, 200);
  const files = await filesOf(manager, `weekly/${WEEK}`);
  assert.equal(files.length, 4);
  assert.equal(files[0].revision, 2);
  assert.ok(files[0].reason.includes('خطأ في الاسم'));
  const text = async file => JSON.stringify(readWorkbook((await manager.get(`/api/report-files/${file.id}`)).data));
  const book = (list, revision) => list.find(file => file.format === 'xlsx' && file.revision === revision);
  assert.ok((await text(book(files, 2))).includes('بعد التصحيح'));
  assert.equal((await text(book(first, 1))).includes('بعد التصحيح'), false);
});

test('the month counts archived weeks only and names the open one', async () => {
  s.at('2026-12-01T09:00:00Z');
  const later = await s.signIn('founder');
  const { report } = (await later.get('/api/reports/monthly/2026-11')).data;
  assert.equal(report.totals.expected, 18);
  assert.equal(report.totals.received, 12);
  const states = Object.fromEntries(report.weeks.map(week => [week.start, week.state]));
  assert.equal(states[WEEK], 'archived');
  assert.equal(states['2026-11-14'], 'open');
  assert.equal(report.openWeeks, 3);
  const december = (await later.get('/api/reports/monthly/2026-12')).data.report;
  assert.equal(december.totals.expected, 0);
  assert.equal(december.weeks[0].start, '2026-11-28');
  assert.equal(december.weeks[1].state, 'later');
  const [summary] = readWorkbook((await later.get('/api/reports/monthly/2026-11/xlsx')).data);
  assert.ok(summary.rows.flat().includes('أسبوع غير مؤرشف'));
});

test('the month is for the founder and the manager only', async () => {
  for (const part of ['', '/xlsx', '/print']) assert.equal((await archivist.get(`/api/reports/monthly/2026-11${part}`)).status, 403);
  assert.equal((await manager.get('/api/reports/monthly/2026-11')).status, 200);
});

test('the list of weeks shows state and counts, newest first', async () => {
  const { weeks } = (await archivist.get('/api/weeks')).data;
  assert.equal(weeks[0].start, WEEK);
  assert.equal(weeks[0].archived, true);
  assert.equal(weeks[0].totals.missing, 6);
  assert.equal(weeks[1].start, '2026-11-14');
  assert.equal(weeks.at(-1).start, '2026-10-31', 'the list stops at the week the first person started');
});
