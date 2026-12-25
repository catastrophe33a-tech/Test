import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, THURSDAY } from './helpers.js';

let s, sara, ali, manager;
before(async () => {
  s = await startServer();
  [sara, ali, manager] = await Promise.all(['sara', 'ali', 'manager'].map(name => s.signIn(name)));
});
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

let count = 0;
export const task = (title, more = {}) => ({ id: `item-${String(++count).padStart(6, '0')}`, kind: 'task', title, ...more });
const save = (who, day, body) => who.put(`/api/my/entries/${day}`, { rev: 0, notes: '', items: [], submit: false, ...body });

test('draft, submit, return with a note, reply, approve', async () => {
  const day = '2026-11-24';
  const item = task('زيارة الموقع', { detail: 'فحص الأجهزة' });
  let entry = (await save(sara, day, { items: [item] })).data.entry;
  assert.equal(entry.status, 'draft');
  assert.equal((await manager.get('/api/review')).data.entries.length, 0);

  entry = (await save(sara, day, { rev: entry.rev, items: [item], notes: 'ملاحظة', submit: true })).data.entry;
  assert.equal(entry.status, 'pending');
  const [waiting] = (await manager.get('/api/review')).data.entries;
  assert.equal(waiting.user, 'سارة كريم');
  assert.equal(waiting.team, 'الفريق الميداني');
  assert.equal(waiting.items[0].detail, 'فحص الأجهزة');

  assert.equal((await manager.post(`/api/entries/${entry.id}/return`, { rev: waiting.rev, note: '' })).status, 400);
  assert.equal((await manager.post(`/api/entries/${entry.id}/return`, { rev: waiting.rev, note: 'أضيفي اسم الموقع' })).status, 200);
  assert.ok((await sara.get('/api/notifications')).data.notifications[0].body.includes('أضيفي اسم الموقع'));
  const week = (await sara.get('/api/my/week?week=2026-11-21')).data;
  entry = week.days.find(d => d.day === day).entry;
  assert.equal(entry.status, 'returned');
  assert.equal(entry.reviewNote, 'أضيفي اسم الموقع');
  assert.deepEqual(week.returned, [day]);
  assert.equal((await manager.get(`/api/entries/${entry.id}`)).status, 404, 'a returned entry is the registrar\'s again');

  entry = (await save(sara, day, { rev: entry.rev, items: [{ ...item, title: 'زيارة موقع المخزن' }], reply: 'أضفته', submit: true })).data.entry;
  const again = (await manager.get('/api/review')).data.entries[0];
  assert.equal(again.reply, 'أضفته');
  assert.equal((await manager.post(`/api/entries/${entry.id}/approve`, { rev: again.rev })).status, 200);
  const full = (await manager.get(`/api/entries/${entry.id}`)).data.entry;
  assert.equal(full.status, 'approved');
  assert.equal(full.version, 1);
  assert.equal(full.versions.length, 1);
  assert.equal(full.versions[0].content.items[0].title, 'زيارة موقع المخزن');
});

test('Friday, a later day, a day before joining and nonsense are refused', async () => {
  const items = [task('x')];
  s.at('2026-11-27T09:00:00Z');
  const friday = await s.signIn('sara');
  assert.equal((await save(friday, '2026-11-27', { items })).status, 400);
  assert.equal((await save(friday, '2026-11-28', { items })).status, 400);
  assert.equal((await save(friday, '2026-10-29', { items })).status, 400);
  assert.equal((await save(friday, 'today', { items })).status, 400);
  assert.equal((await save(friday, '2026-02-31', { items })).status, 400);
  assert.equal((await friday.get('/api/my/week')).data.start, '2026-11-21');
});

test('the new day opens at midnight in Baghdad', async () => {
  s.at('2026-11-25T20:59:00Z');
  const night = await s.signIn('ali');
  assert.equal((await save(night, '2026-11-26', { items: [task('مبكر')] })).status, 400);
  s.at('2026-11-25T21:30:00Z');
  assert.equal((await save(night, '2026-11-26', { items: [task('بعد منتصف الليل')] })).status, 200);
});

test('an empty entry can be a draft but cannot be sent', async () => {
  assert.equal((await save(sara, '2026-11-23', { submit: true })).status, 400);
  assert.equal((await save(sara, '2026-11-23', { notes: 'فكرة' })).status, 200);
});

test('text is checked: length, title, kind, duplicate ids', async () => {
  const day = '2026-11-22';
  for (const items of [
    [task('')], [task('   ')], [task('x'.repeat(201))], [{ ...task('x'), kind: 'other' }], [{ ...task('x'), id: 'a b' }],
    [{ ...task('x'), id: 'same-id-1' }, { ...task('y'), id: 'same-id-1' }], Array.from({ length: 41 }, () => task('x')), 'x', [null]
  ]) assert.equal((await save(sara, day, { items })).status, 400, JSON.stringify(items).slice(0, 60));
});

test('a late approval of a changed entry is refused, and so is a late save', async () => {
  const day = '2026-11-25';
  const item = task('الأولى');
  let entry = (await save(ali, day, { items: [item], submit: true })).data.entry;
  const seen = entry.rev;
  entry = (await save(ali, day, { rev: entry.rev, items: [{ ...item, title: 'الثانية' }], submit: true })).data.entry;
  const late = await manager.post(`/api/entries/${entry.id}/approve`, { rev: seen });
  assert.equal(late.status, 409);
  assert.equal(late.data.code, 'changed');

  assert.equal((await save(ali, day, { rev: seen, items: [item] })).status, 409, 'an old tab cannot overwrite');
  assert.equal((await manager.post(`/api/entries/${entry.id}/approve`, { rev: entry.rev })).status, 200);
  const after = await save(ali, day, { rev: entry.rev, items: [item] });
  assert.equal(after.status, 409);
  const full = (await manager.get(`/api/entries/${entry.id}`)).data.entry;
  assert.equal(full.items[0].title, 'الثانية');
});

test('two approvals at the same moment make one version', async () => {
  const entry = (await save(sara, '2026-11-21', { items: [task('مرة واحدة')], submit: true })).data.entry;
  const both = await Promise.all([1, 2].map(() => manager.post(`/api/entries/${entry.id}/approve`, { rev: entry.rev })));
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409]);
  assert.equal((await s.db.prepare('SELECT COUNT(*) AS n FROM entry_versions WHERE entry_id = ?').bind(entry.id).first()).n, 1);
});

test('saving a pending entry without sending takes it back', async () => {
  const item = task('ناقصة');
  let entry = (await save(sara, '2026-11-26', { items: [item], submit: true })).data.entry;
  entry = (await save(sara, '2026-11-26', { rev: entry.rev, items: [item] })).data.entry;
  assert.equal(entry.status, 'draft');
  assert.ok(!(await manager.get('/api/review')).data.entries.some(e => e.id === entry.id));
});

test('only the manager corrects, with a reason, and the old text stays', async () => {
  const [{ id }] = (await s.db.prepare("SELECT id FROM entries WHERE status = 'approved' AND user_id = 2").all()).results;
  const before = (await manager.get(`/api/entries/${id}`)).data.entry;
  const body = { rev: before.rev, notes: 'مصحح', items: [{ ...before.items[0], title: 'العنوان الصحيح' }], reason: 'خطأ في العنوان' };
  assert.equal((await manager.post(`/api/entries/${id}/correct`, { ...body, reason: ' ' })).status, 400);
  assert.equal((await ali.post(`/api/entries/${id}/correct`, body)).status, 403);
  assert.equal((await manager.post(`/api/entries/${id}/correct`, body)).status, 200);
  assert.equal((await manager.post(`/api/entries/${id}/correct`, body)).status, 409, 'the same correction twice');
  const after = (await manager.get(`/api/entries/${id}`)).data.entry;
  assert.equal(after.version, 2);
  assert.deepEqual(after.versions.map(v => [v.version, v.reason, v.content.items[0].title]), [
    [2, 'خطأ في العنوان', 'العنوان الصحيح'], [1, 'اعتماد', 'الثانية']
  ]);
  assert.equal(after.versions[0].by, 'المدير');
});

test('the database itself refuses to lose approved content', async () => {
  const { id } = await s.db.prepare("SELECT id FROM entries WHERE status = 'approved' LIMIT 1").first();
  await assert.rejects(s.db.prepare('DELETE FROM entry_versions').run(), /entry_versions/);
  await assert.rejects(s.db.prepare("UPDATE entry_versions SET content = ''").run(), /entry_versions/);
  await assert.rejects(s.db.prepare("UPDATE entries SET notes = 'x' WHERE id = ?").bind(id).run(), /new version/);
  await assert.rejects(s.db.prepare("UPDATE entries SET status = 'draft' WHERE id = ?").bind(id).run(), /new version/);
});

test('a registrar sees only their own entries', async () => {
  const other = await s.db.prepare("SELECT id FROM entries WHERE user_id = 2 AND status = 'approved'").first();
  assert.equal((await sara.get(`/api/entries/${other.id}`)).status, 403);
  assert.equal((await sara.get('/api/review')).status, 403);
  const week = (await sara.get('/api/my/week?week=2026-11-21')).data;
  assert.ok(week.days.every(day => !day.entry || day.entry.userId === 1));
  assert.equal((await manager.get('/api/my/week')).status, 403);
});
