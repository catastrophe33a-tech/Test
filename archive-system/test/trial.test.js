// The trial page runs the same server code on stand-ins for the database and the storage. This checks the stand-ins.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { sha256Hex } from '../public/js/password.js';
import { migrations } from '../scripts/migrations.js';
import { ACCOUNTS, PEOPLE, seedSample } from '../scripts/sample.js';
import { createApp } from '../src/app.js';
import { runJobs } from '../src/jobs.js';
import { createD1, migrate } from '../trial/d1.js';
import { createR2 } from '../trial/r2.js';

const NOW = Date.parse('2026-12-25T09:00:00Z'); // a Friday, so the week that ended yesterday waits for the archivist
const WEEK = '2026-12-19';
const session = { read: request => request.headers.get('x-session'), headers: token => ({ 'x-session': token }) };
const app = createApp({ clock: () => NOW, session });
let SQL, env, secrets;

before(async () => {
  SQL = await createRequire(import.meta.url)('sql.js/dist/sql-asm.js')();
  const db = createD1(SQL);
  migrate(db, migrations, 0);
  env = { DB: db, FILES: createR2(new Map()) };
  secrets = Object.fromEntries(await Promise.all(PEOPLE.map(async ({ username }) => [username, await sha256Hex(new TextEncoder().encode(`trial:${username}`))])));
  const started = performance.now();
  await seedSample(env, NOW, secrets);
  console.log(`sample data in ${Math.round(performance.now() - started)} ms, ${Math.round(db.bytes().length / 1024)} KB`);
});

async function as(username) {
  const login = await app.fetch(new Request('http://trial/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, secret: secrets[username] }) }), env);
  assert.equal(login.status, 200, await login.clone().text());
  const token = login.headers.get('x-session');
  return async (method, path, body, headers = {}) => {
    const plain = body && !(body instanceof Uint8Array);
    const response = await app.fetch(new Request(`http://trial${path}`, { method, headers: { 'x-session': token, ...(plain && { 'content-type': 'application/json' }), ...headers }, body: plain ? JSON.stringify(body) : body }), env);
    return { status: response.status, response, data: response.headers.get('content-type')?.startsWith('application/json') ? await response.clone().json() : null };
  };
}

test('a statement reports what it changed, and a failed batch changes nothing', async () => {
  const db = createD1(SQL);
  db.script('CREATE TABLE a (id INTEGER PRIMARY KEY, n INTEGER NOT NULL); CREATE TABLE b (a_id INTEGER REFERENCES a (id));');
  const made = await db.prepare('INSERT INTO a (n) VALUES (?), (?)').bind(1, 2).run();
  assert.deepEqual(made.meta, { changes: 2, last_row_id: 2 });
  assert.equal((await db.prepare('UPDATE a SET n = 5 WHERE id = ?').bind(9).run()).meta.changes, 0);
  assert.deepEqual((await db.prepare('UPDATE a SET n = n + ?1 WHERE n < ?2 + ?1 RETURNING id, n').bind(1, 1).all()).results, [{ id: 1, n: 2 }]);
  assert.equal(await db.prepare('SELECT * FROM a WHERE id = 9').first(), null);
  await assert.rejects(db.batch([db.prepare('DELETE FROM a'), db.prepare('INSERT INTO a (n) VALUES (NULL)')]), /NOT NULL/);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM a').first()).n, 2);
  await assert.rejects(async () => db.prepare('SELECT ?').bind(undefined).all(), /undefined/);
  db.bytes();
  await assert.rejects(async () => db.prepare('INSERT INTO b VALUES (77)').run(), /FOREIGN KEY/, 'still checked after a copy was taken');
});

test('storage refuses bytes that do not match, and reads a part', async () => {
  const files = createR2(new Map());
  const bytes = new TextEncoder().encode('%PDF-1.4 sample');
  await assert.rejects(files.put('x', bytes, { sha256: '0'.repeat(64) }), /checksum/);
  assert.equal(await files.get('x'), null);
  assert.equal((await files.put('x', bytes, { sha256: await sha256Hex(bytes) })).size, bytes.length);
  assert.equal(new TextDecoder().decode(await (await files.get('x', { range: { offset: 0, length: 5 } })).arrayBuffer()), '%PDF-');
  await files.delete(['x']);
  assert.equal(await files.get('x'), null);
});

test('every trial account signs in and sees its own data', async () => {
  for (const { username, role } of ACCOUNTS) {
    const { data } = await (await as(username))('GET', '/api/me');
    assert.equal(data.user.role, role);
  }
});

test('a week goes from the registrar to the archive', async () => {
  const [registrar, manager, archivist, founder, tech] = await Promise.all(ACCOUNTS.map(({ username }) => as(username)));
  const day = '2026-12-24';
  const item = { id: crypto.randomUUID(), kind: 'document', title: 'محضر التجربة', ref: '55/2026', category: 'محضر', detail: '' };
  const saved = await registrar('PUT', `/api/my/entries/${day}`, { rev: 0, notes: '', reply: '', items: [item], submit: false });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const bytes = new TextEncoder().encode('%PDF-1.4 trial');
  const attached = await registrar('POST', `/api/my/entries/${day}/files?item=${item.id}`, bytes, { 'x-file-name': encodeURIComponent('محضر.pdf'), 'x-file-sha256': await sha256Hex(bytes) });
  assert.equal(attached.status, 201, JSON.stringify(attached.data));
  const { entry } = attached.data;
  const sent = await registrar('PUT', `/api/my/entries/${day}`, { rev: entry.rev, notes: '', reply: '', items: [item], submit: true });
  assert.equal(sent.data.entry.status, 'pending');

  const pending = (await manager('GET', '/api/review')).data.entries;
  assert.ok(pending.some(({ id }) => id === entry.id));
  for (const { id, rev } of pending) assert.equal((await manager('POST', `/api/entries/${id}/approve`, { rev })).status, 200);

  const archived = await archivist('POST', `/api/weeks/${WEEK}/archive`, { name: 'هدى', note: '' });
  assert.equal(archived.status, 201, JSON.stringify(archived.data));
  const late = await registrar('PUT', `/api/my/entries/${day}`, { rev: 99, notes: '', reply: '', items: [item], submit: true });
  assert.equal(late.data.code, 'week_archived');

  const month = await founder('GET', '/api/reports/monthly/2026-12');
  assert.equal(month.data.report.weeks.filter(week => week.state === 'archived').length, 4);
  const found = (await founder('GET', `/api/archive?q=${encodeURIComponent('٥٥/2026')}`)).data.entries;
  assert.equal(found.length, 1);
  const file = await founder('GET', `/api/files/${found[0].items[0].files[0].id}`);
  assert.deepEqual(new Uint8Array(await file.response.arrayBuffer()), bytes);
  const sheet = new Uint8Array(await (await founder('GET', '/api/reports/monthly/2026-12/xlsx')).response.arrayBuffer());
  assert.equal(String.fromCharCode(sheet[0], sheet[1]), 'PK');

  assert.equal((await tech('POST', '/api/admin/backups', {})).status, 201);
  const [backup] = (await tech('GET', '/api/admin/backups')).data.backups;
  assert.equal((await tech('POST', `/api/admin/backups/${backup.id}/verify`, {})).data.ok, true);
});

test('the hourly run finishes its work, and a copy of the database opens again', async () => {
  let runs = 0;
  while ((await runJobs(env, NOW)).length) assert.ok(++runs < 12);
  assert.ok(runs > 0);
  const copy = createD1(SQL, env.DB.bytes());
  const count = async db => (await db.prepare('SELECT COUNT(*) AS n FROM audit_log').first()).n;
  assert.equal(await count(copy), await count(env.DB));
});

test('data kept by an older version of the page is brought up to date', async () => {
  const db = createD1(SQL);
  migrate(db, migrations.slice(0, 1), 0);
  await db.prepare("INSERT INTO job_runs (key, at) VALUES ('backup:2026-12-25', ?)").bind(NOW - 5 * 3600e3).run();
  migrate(db, migrations, 1);
  await runJobs({ DB: db, FILES: createR2(new Map()) }, NOW);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM backups').first()).n, 0, 'what was done before is not done again');
});
