import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { item, register, startServer, WEEK } from './helpers.js';
import { runJobs } from '../src/jobs.js';
import { restoreInto, TABLES } from '../src/backup.js';

let s, sara, ali, manager, archivist, tech;
const run = when => runJobs(s.env, Date.parse(when));
before(async () => {
  s = await startServer();
  await s.db.prepare("UPDATE users SET start_day = '2026-11-21' WHERE role = 'registrar'").run();
  [sara, ali, manager, archivist, tech] = await Promise.all(['sara', 'ali', 'manager', 'archivist', 'tech'].map(name => s.signIn(name)));
  for (const day of [21, 22, 23, 24, 25, 26]) await register(sara, manager, `2026-11-${day}`);
  await register(ali, manager, '2026-11-21', 'approved', [item("نص فيه 'علامة' و\nسطر ثانٍ"), item('وثيقة', { kind: 'document', ref: '7' })]);
});
after(() => s.close());

test('the first run after local midnight stores yesterday once', async () => {
  assert.deepEqual(await run('2026-11-23T20:00:00Z'), ['daily:2026-11-22'], 'before midnight only the older day is due');
  assert.deepEqual(await run('2026-11-23T21:00:00Z'), ['daily:2026-11-23']);
  assert.deepEqual(await run('2026-11-23T22:00:00Z'), ['daily:2026-11-21'], 'a day that was missed is made up for, one per run');
  assert.deepEqual(await run('2026-11-23T23:00:00Z'), []);
  const { files } = (await manager.get('/api/reports/daily/2026-11-23')).data;
  assert.deepEqual(files.map(file => file.by), ['النظام', 'النظام']);
});

test('on Thursday evening only people with missing days get a reminder', async () => {
  await run('2026-11-25T21:00:00Z');
  await run('2026-11-25T22:00:00Z');
  assert.deepEqual(await run('2026-11-26T14:00:00Z'), []);
  assert.deepEqual(await run('2026-11-26T15:00:00Z'), [`remind:${WEEK}`]);
  assert.deepEqual(await run('2026-11-26T16:00:00Z'), []);
  assert.equal((await ali.get('/api/notifications')).data.notifications.filter(n => n.link === `week-${WEEK}`).length, 1);
  assert.equal((await sara.get('/api/notifications')).data.notifications.filter(n => n.link === `week-${WEEK}`).length, 0);
  assert.equal((await archivist.get('/api/notifications')).data.notifications.length, 1);
});

test('Friday makes a backup and no daily report of Friday', async () => {
  assert.deepEqual(await run('2026-11-27T01:00:00Z'), ['daily:2026-11-26']);
  assert.deepEqual(await run('2026-11-27T02:00:00Z'), ['backup:2026-11-27']);
  assert.deepEqual(await run('2026-11-28T02:00:00Z'), []);
});

test('a job that was cut off half way is tried again after three hours', async () => {
  const cutOff = Date.parse('2026-11-27T05:00:00Z');
  await s.db.batch([
    s.db.prepare("DELETE FROM job_runs WHERE key = 'backup:2026-11-27'"),
    s.db.prepare("INSERT INTO job_runs (key, at, done) VALUES ('backup:2026-11-27', ?, 0)").bind(cutOff)
  ]);
  assert.deepEqual(await run('2026-11-27T07:00:00Z'), [], 'it may still be running');
  assert.deepEqual(await run('2026-11-27T08:00:00Z'), ['backup:2026-11-27']);
  assert.deepEqual(await run('2026-11-27T12:00:00Z'), [], 'done once is enough');
});

test('the monthly report is stored after the month ends and again when a week is archived late', async () => {
  s.at('2026-12-01T09:00:00Z');
  const seen = [];
  for (let hour = 0; hour < 8; hour++) seen.push(...await run(`2026-12-01T0${hour}:00:00Z`));
  assert.ok(seen.includes('monthly:2026-11'), seen.join());
  const late = await s.signIn('archivist');
  assert.equal((await late.post(`/api/weeks/${WEEK}/archive`, { name: 'المؤرشف', note: '' })).status, 201);
  assert.deepEqual(await run('2026-12-01T10:00:00Z'), ['refresh:monthly:2026-11']);
  assert.deepEqual(await run('2026-12-01T11:00:00Z'), []);
  const boss = await s.signIn('manager');
  assert.equal((await boss.get('/api/reports/monthly/2026-11')).data.files[0].revision, 2);
});

test('a restored backup equals the original, table by table', async () => {
  s.at('2026-12-01T12:00:00Z');
  tech = await s.signIn('tech');
  assert.equal((await tech.post('/api/admin/backups', {})).status, 201);
  const { r2_key: key } = await s.db.prepare('SELECT r2_key FROM backups ORDER BY id DESC LIMIT 1').first();
  const bytes = new Uint8Array(await (await s.env.FILES.get(key)).arrayBuffer());
  await restoreInto(s.env.DB2, bytes);
  const rows = async (db, table) => (await db.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`).all()).results;
  let compared = 0;
  for (const table of TABLES) {
    if (table === 'backups' || table === 'audit_log') continue; // the backup itself adds a row to both
    const original = await rows(s.db, table);
    assert.deepEqual(await rows(s.env.DB2, table), original, table);
    compared += original.length;
  }
  assert.ok(compared > 40, `${compared} rows compared`);
  const { results } = await s.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf%' AND name NOT LIKE 'd1_%'").all();
  assert.deepEqual(results.map(row => row.name).filter(name => !TABLES.includes(name)).sort(), ['login_addresses', 'login_attempts', 'sessions'], 'no table is forgotten');
});

test('the check passes for a sound backup and fails for a changed one', async () => {
  const { backups } = (await tech.get('/api/admin/backups')).data;
  assert.equal(backups.length, 3);
  assert.equal(JSON.stringify(backups).includes('r2_key'), false);
  assert.equal((await tech.post(`/api/admin/backups/${backups[0].id}/verify`, {})).data.ok, true);
  const { r2_key: key } = await s.db.prepare('SELECT r2_key FROM backups WHERE id = ?').bind(backups[0].id).first();
  await s.env.FILES.put(key, 'ليس نسخة');
  assert.equal((await tech.post(`/api/admin/backups/${backups[0].id}/verify`, {})).data.ok, false);
  await s.env.FILES.delete(key);
  assert.equal((await tech.post(`/api/admin/backups/${backups[0].id}/verify`, {})).data.ok, false);
  assert.equal((await tech.get('/api/admin/backups')).data.backups[0].ok, false);
});

test('old sessions and login counts are cleared', async () => {
  await s.db.prepare("INSERT INTO login_attempts VALUES ('old', 2, 0, 0)").run();
  await run('2026-12-05T12:00:00Z');
  await run('2026-12-05T13:00:00Z');
  assert.equal(await s.db.prepare("SELECT 1 FROM login_attempts WHERE username = 'old'").first(), null);
  assert.equal((await s.db.prepare('SELECT COUNT(*) AS n FROM sessions').first()).n, 0);
});
