import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { item, readWorkbook, register, startServer, THURSDAY, WEEK } from './helpers.js';

let s, sara, ali, noor, manager, archivist, founder;
const d = n => `2026-11-${n}`;
before(async () => {
  s = await startServer();
  [sara, ali, noor, manager, archivist, founder] = await Promise.all(['sara', 'ali', 'noor', 'manager', 'archivist', 'founder'].map(name => s.signIn(name)));
  for (const day of [21, 22, 23, 24]) await register(sara, manager, d(day));
  await register(sara, manager, d(25), 'pending', [item('=1+1 <b>غامق</b>'), item('كتاب من أحمد', { kind: 'document', ref: '١٢٣', category: 'كتاب وارد' })], '<img src=x onerror=alert(1)>');
  await register(ali, manager, d(21));
  await register(ali, manager, d(22), 'draft', [item('سر المسودة')]);
  await register(ali, manager, d(23), 'returned', [item('سر المعاد')]);
  for (const day of [21, 22, 23, 24, 25, 26]) await register(noor, manager, d(day));
});
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

test('the week counts drafts and returned entries as missing, and teams add up to the total', async () => {
  const { report } = (await archivist.get(`/api/reports/weekly/${WEEK}`)).data;
  assert.deepEqual(report.totals, { expected: 18, received: 12, missing: 6, approved: 11, pending: 1 });
  for (const key of Object.keys(report.totals)) assert.equal(report.teams.reduce((sum, team) => sum + team[key], 0), report.totals[key], key);
  const aliRow = report.people.find(person => person.name === 'علي حسن');
  assert.deepEqual(aliRow.cells.map(cell => cell.state), ['approved', 'draft', 'returned', 'none', 'none', 'none']);
  assert.equal(aliRow.missing, 5);
  assert.equal(report.missing.length, 6);
});

test('nobody reads a draft or a returned entry through a report', async () => {
  for (const path of [`weekly/${WEEK}`, `daily/${d(22)}`, `daily/${d(23)}`]) {
    const text = JSON.stringify((await manager.get(`/api/reports/${path}`)).data);
    assert.equal(/سر المسودة|سر المعاد/.test(text), false, path);
  }
});

test('the daily report names who registered and who did not', async () => {
  const { report } = (await founder.get(`/api/reports/daily/${d(25)}`)).data;
  assert.deepEqual(report.totals, { expected: 3, received: 2, missing: 1, approved: 1, pending: 1 });
  assert.deepEqual(report.missing.map(row => row.name), ['علي حسن']);
  assert.equal(report.entries.length, 2);
});

test('days still to come are neither expected nor missing', async () => {
  s.at('2026-11-23T09:00:00Z');
  const early = await s.signIn('manager');
  const { report } = (await early.get(`/api/reports/weekly/${WEEK}`)).data;
  assert.equal(report.totals.expected, 9);
  assert.equal(report.people[0].cells[5].state, 'later');
});

test('Friday, a bad date and another weekday as a week are refused', async () => {
  assert.equal((await manager.get('/api/reports/daily/2026-11-27')).status, 400);
  assert.equal((await manager.get('/api/reports/daily/x')).status, 400);
  assert.equal((await manager.get('/api/reports/weekly/2026-11-22')).status, 400);
  assert.equal((await manager.get('/api/reports/monthly/2026-13')).status, 400);
});

test('someone who joined mid-week or was disabled is not missing outside their period', async () => {
  await s.db.prepare("UPDATE users SET start_day = '2026-11-24' WHERE id = 3").run();
  await s.db.prepare("UPDATE users SET active = 0, end_day = '2026-11-23' WHERE id = 2").run();
  const { report } = (await manager.get(`/api/reports/weekly/${WEEK}`)).data;
  const row = name => report.people.find(person => person.name === name);
  assert.deepEqual(row('علي حسن').cells.map(cell => cell.expected), [true, true, false, false, false, false]);
  assert.equal(row('علي حسن').missing, 1);
  assert.deepEqual(row('نور محمد').cells.map(cell => cell.expected), [false, false, false, true, true, true]);
  assert.equal(row('نور محمد').expected, 3);
  assert.equal(row('نور محمد').received, 3, 'extra days show in the grid but do not raise the rate over 100%');
  assert.equal(row('نور محمد').cells[0].state, 'approved');
  await s.db.prepare("UPDATE users SET start_day = '2026-11-01' WHERE id = 3").run();
  await s.db.prepare('UPDATE users SET active = 1, end_day = NULL WHERE id = 2').run();
});

test('Excel holds the same numbers, and markup or formulas stay text', async () => {
  const response = await manager.get(`/api/reports/weekly/${WEEK}/xlsx`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /attachment; filename\*=UTF-8''.*\.xlsx/);
  const [summary, entries, missing] = readWorkbook(response.data);
  const total = summary.rows.find(row => row[0] === 'المجموع');
  assert.deepEqual(total.slice(1, 4), [18, 12, 6]);
  const risky = entries.rows.flat().find(cell => String(cell).includes('=1+1'));
  assert.ok(risky.includes('<b>غامق</b>'));
  assert.equal(entries.types.flat().includes('f'), false);
  assert.equal(missing.rows.filter(row => row.includes('علي حسن')).length, 5);
});

test('the print page escapes what people typed and allows no foreign code', async () => {
  const response = await manager.get(`/api/reports/weekly/${WEEK}/print`);
  const html = new TextDecoder().decode(response.data);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.ok(html.includes('&lt;b&gt;غامق&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(/<b>غامق|<img src=x/.test(html), false);
  assert.ok(html.includes('dir="rtl"'));
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal(/script-src[^;]*unsafe/.test(response.headers.get('content-security-policy')), false);
});

test('only the manager comments, the founder and the archivist read it', async () => {
  const path = `/api/reports/weekly/${WEEK}`;
  assert.equal((await manager.post(`${path}/comments`, { body: 'أسبوع جيد' })).status, 201);
  assert.equal((await founder.post(`${path}/comments`, { body: 'x' })).status, 403);
  assert.equal((await archivist.post(`${path}/comments`, { body: 'x' })).status, 403);
  assert.equal((await founder.get(path)).data.comments[0].body, 'أسبوع جيد');
});

test('the archive finds approved entries in any spelling, by number, person, team and date', async () => {
  const [{ id, rev }] = (await manager.get('/api/review')).data.entries;
  const count = async query => (await founder.get(`/api/archive?${new URLSearchParams(query)}`)).data.entries.length;
  assert.equal(await count({ q: 'احمد' }), 0, 'a pending entry is not in the archive');
  await manager.post(`/api/entries/${id}/approve`, { rev });
  assert.equal(await count({ q: 'احمد' }), 1);
  assert.equal(await count({ q: '123' }), 1);
  assert.equal(await count({ q: '١٢٣' }), 1);
  assert.equal(await count({ q: '%' }), 0, 'a percent sign is an ordinary character');
  assert.equal(await count({ q: 'كلمة-طويلة-جداً-لا-توجد-في-أي-مكان-من-الأرشيف-كله' }), 0, 'a long word is fine');
  assert.equal(await count({ q: 'ساره' }), 5);
  assert.equal(await count({ team: 2 }), 6);
  assert.equal(await count({ user: 1, from: d(24), to: d(25) }), 2);
  assert.equal(await count({ q: 'سر المسودة' }), 0);
  assert.equal((await sara.get('/api/archive')).status, 403);
});

test('the archive pages through long results without gaps', async () => {
  const first = (await founder.get('/api/archive?size=5')).data;
  assert.equal(first.entries.length, 5);
  const seen = new Set(first.entries.map(entry => entry.id));
  let { next } = first;
  while (next) {
    const page = (await founder.get(`/api/archive?size=5&before=${next}`)).data;
    for (const entry of page.entries) { assert.equal(seen.has(entry.id), false); seen.add(entry.id); }
    next = page.next;
  }
  assert.equal(seen.size, 12);
});
