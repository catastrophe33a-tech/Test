import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { register, secretFor, startServer, THURSDAY, WEEK } from './helpers.js';
import { TABLES } from '../src/backup.js';
import { hashSecret } from '../src/auth.js';

// `old` has a month of work and a backup. `fresh` is a new database with one technical manager, as after a loss.
let old, fresh, file, bytes;
before(async () => {
  old = await startServer();
  const sara = await old.signIn('sara');
  const manager = await old.signIn('manager');
  for (const day of ['2026-11-21', '2026-11-22', '2026-11-23']) await register(sara, manager, day);
  await register(sara, manager, '2026-11-24', 'draft');
  old.at('2026-11-27T09:00:00Z');
  assert.equal((await (await old.signIn('archivist')).post(`/api/weeks/${WEEK}/archive`, { name: 'المؤرشف', note: '' })).status, 201);
  const tech = await old.signIn('tech');
  assert.equal((await tech.post('/api/admin/backups', {})).status, 201);
  const { r2_key: key } = await old.db.prepare('SELECT r2_key FROM backups').first();
  file = key.slice('backups/'.length);
  bytes = new Uint8Array(await (await old.env.FILES.get(key)).arrayBuffer());

  fresh = await startServer();
  await fresh.db.batch([fresh.db.prepare('DELETE FROM users WHERE id <> 7'), fresh.db.prepare('DELETE FROM teams')]);
  const { hash, salt, rounds } = await hashSecret(await secretFor('newtech'));
  await fresh.db.prepare("UPDATE users SET username = 'newtech', name = 'حساب مؤقت', hash = ?, salt = ?, rounds = ? WHERE id = 7").bind(hash, salt, rounds).run();
  await fresh.env.FILES.put(key, bytes, { sha256: (await old.db.prepare('SELECT sha256 FROM backups').first()).sha256 });
});
after(async () => { await old?.close(); await fresh?.close(); });

const restoreBody = async (username, password) => ({ file, secret: await secretFor(username, password) });

test('the technical manager can download a backup as it is stored', async () => {
  const tech = await old.signIn('tech');
  const response = await tech.get('/api/admin/backups/1/file');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/gzip');
  assert.deepEqual(response.data, bytes);
  assert.equal((await tech.get('/api/admin/backups/99/file')).status, 404);
});

test('a database with data is never restored over', async () => {
  const tech = await old.signIn('tech');
  const shown = await tech.get('/api/admin/restore');
  assert.equal(shown.data.isNew, false);
  assert.deepEqual(shown.data.files.map(stored => stored.file), [file]);
  const refused = await tech.post('/api/admin/restore', await restoreBody('tech'));
  assert.deepEqual([refused.status, refused.data.code], [409, 'not_new']);
  assert.equal((await old.db.prepare('SELECT COUNT(*) AS n FROM entries').first()).n, 4);
});

test('a restore asks for the password, and five wrong ones sign the person out', async () => {
  fresh.at(THURSDAY);
  const tech = await fresh.signIn('newtech');
  for (let i = 0; i < 4; i++) {
    const wrong = await tech.post('/api/admin/restore', await restoreBody('newtech', 'ليست كلمة السر'));
    assert.deepEqual([wrong.status, wrong.data.code], [400, 'wrong_password']);
  }
  const fifth = await tech.post('/api/admin/restore', await restoreBody('newtech', 'ليست كلمة السر'));
  assert.deepEqual([fifth.status, fifth.data.code], [401, 'signed_out']);
  assert.equal((await tech.get('/api/me')).status, 401);
  assert.equal((await fresh.call('POST', '/api/login', { username: 'newtech', secret: await secretFor('newtech') })).status, 429);
  fresh.at(THURSDAY + 16 * 60e3);
});

test('a changed or unreadable file is refused and nothing changes', async () => {
  const tech = await fresh.signIn('newtech');
  const key = `backups/${file}`;
  await fresh.env.FILES.put('backups/broken.json.gz', 'ليس نسخة');
  const broken = await tech.post('/api/admin/restore', { ...await restoreBody('newtech'), file: 'broken.json.gz' });
  assert.deepEqual([broken.status, broken.data.code], [400, 'unreadable']);
  const flipped = bytes.slice();
  flipped[flipped.length - 5] ^= 1;
  await fresh.env.FILES.put(key, flipped);
  const changed = await tech.post('/api/admin/restore', await restoreBody('newtech'));
  assert.equal(changed.status, 400);
  await fresh.env.FILES.put(key, bytes, { sha256: (await old.db.prepare('SELECT sha256 FROM backups').first()).sha256 });
  assert.equal((await tech.post('/api/admin/restore', { ...await restoreBody('newtech'), file: '../x.json.gz' })).status, 400);
  assert.equal((await tech.get('/api/me')).status, 200, 'still signed in');
  assert.equal((await tech.get('/api/admin/restore')).data.isNew, true);
  await fresh.env.FILES.delete('backups/broken.json.gz');
});

test('a new database is filled from the backup, and the audit log only grows', async () => {
  const tech = await fresh.signIn('newtech');
  const shown = await tech.get('/api/admin/restore');
  assert.equal(shown.data.isNew, true);
  const before = (await fresh.db.prepare('SELECT action FROM audit_log ORDER BY id').all()).results.map(row => row.action);
  const done = await tech.post('/api/admin/restore', await restoreBody('newtech'));
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.match(done.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await tech.get('/api/me')).status, 401, 'everyone is signed out');

  const rows = async (db, table) => (await db.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`).all()).results;
  for (const table of TABLES) {
    if (table === 'audit_log' || table === 'backups') continue;
    assert.deepEqual(await rows(fresh.db, table), await rows(old.db, table), table);
  }
  const listed = (await fresh.db.prepare('SELECT r2_key, check_result FROM backups').all()).results;
  assert.deepEqual(listed, [{ r2_key: `backups/${file}`, check_result: '' }], 'the copy goes back on the list');
  const { results: log } = await fresh.db.prepare('SELECT action, user_name FROM audit_log ORDER BY id').all();
  const original = (await old.db.prepare('SELECT action FROM audit_log ORDER BY id').all()).results.map(row => row.action);
  assert.deepEqual(log.slice(0, before.length).map(row => row.action), before, 'what was there stays first');
  assert.deepEqual(log.slice(before.length, -1).map(row => row.action), original.slice(0, log.length - before.length - 1));
  assert.deepEqual(log.at(-1), { action: 'backup_restored', user_name: 'حساب مؤقت' });

  // The accounts are the ones in the copy, with their passwords.
  assert.equal((await fresh.call('POST', '/api/login', { username: 'newtech', secret: await secretFor('newtech') })).status, 401);
  const sara = await fresh.signIn('sara');
  assert.equal((await sara.get(`/api/my/week?week=${WEEK}`)).status, 200);
  const again = await (await fresh.signIn('tech')).get('/api/admin/restore');
  assert.equal(again.data.isNew, false, 'and it cannot be restored over a second time');
});
