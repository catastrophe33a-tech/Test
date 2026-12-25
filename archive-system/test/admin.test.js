import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { secretFor, startServer, THURSDAY } from './helpers.js';

let s, tech;
before(async () => { s = await startServer(); tech = await s.signIn('tech'); });
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

const person = async (username, more = {}) => ({
  username, name: 'اسم تجريبي', role: 'registrar', teamId: 1, startDay: '2026-11-21', secret: await secretFor(username, 'مؤقتة-12345'), ...more
});

test('a new account signs in with its temporary password and must change it', async () => {
  const made = await tech.post('/api/admin/users', await person('huda'));
  assert.equal(made.status, 201);
  const huda = await s.signIn('huda', 'مؤقتة-12345');
  assert.equal((await huda.get('/api/me')).data.user.mustChange, true);
  assert.equal((await huda.get('/api/notifications')).data.code, 'must_change');
});

test('usernames are unique in any letter case and plain', async () => {
  assert.equal((await tech.post('/api/admin/users', await person('SARA'))).status, 409);
  for (const username of ['ab', 'has space', 'سارة', 'x'.repeat(33), '']) {
    assert.equal((await tech.post('/api/admin/users', await person(username))).status, 400, username);
  }
});

test('a registrar needs a team, other roles have none', async () => {
  assert.equal((await tech.post('/api/admin/users', await person('noteam', { teamId: null }))).status, 400);
  assert.equal((await tech.post('/api/admin/users', await person('noteam', { teamId: 99 }))).status, 400);
  assert.equal((await tech.post('/api/admin/users', await person('badrole', { role: 'king' }))).status, 400);
  assert.equal((await tech.post('/api/admin/users', await person('manager2', { role: 'manager', teamId: 1 }))).status, 201);
  const list = (await tech.get('/api/admin/users')).data.users;
  assert.equal(list.find(user => user.username === 'manager2').team, null);
});

test('the list never holds password data', async () => {
  const text = JSON.stringify((await tech.get('/api/admin/users')).data);
  for (const word of ['hash', 'salt', 'secret', 'rounds']) assert.equal(text.includes(word), false, word);
});

test('disabling ends the sessions and records the last day, enabling starts a new period', async () => {
  const ali = await s.signIn('ali');
  assert.equal((await tech.patch('/api/admin/users/2', { active: false })).status, 200);
  assert.equal((await ali.get('/api/me')).status, 401);
  await assert.rejects(s.signIn('ali'), /401/);
  let row = await s.db.prepare('SELECT active, end_day FROM users WHERE id = 2').first();
  assert.deepEqual(row, { active: 0, end_day: '2026-11-26' });
  s.at('2026-12-01T09:00:00Z');
  tech = await s.signIn('tech');
  assert.equal((await tech.patch('/api/admin/users/2', { active: true })).status, 200);
  row = await s.db.prepare('SELECT active, start_day, end_day FROM users WHERE id = 2').first();
  assert.deepEqual(row, { active: 1, start_day: '2026-12-01', end_day: null });
  s.at(THURSDAY);
  tech = await s.signIn('tech');
});

test('the last technical manager cannot lock everyone out', async () => {
  assert.equal((await tech.patch('/api/admin/users/7', { active: false })).status, 409);
  assert.equal((await tech.patch('/api/admin/users/7', { role: 'manager' })).status, 409);
  assert.equal((await tech.post('/api/admin/users', await person('tech2', { role: 'tech' }))).status, 201);
  const { users } = (await tech.get('/api/admin/users')).data;
  assert.equal((await tech.patch(`/api/admin/users/${users.find(user => user.username === 'tech2').id}`, { active: false })).status, 200);
});

test('a reset gives a new temporary password and ends sessions', async () => {
  const noor = await s.signIn('noor');
  assert.equal((await tech.post('/api/admin/users/3/reset', { secret: await secretFor('noor', 'مؤقتة-999') })).status, 200);
  assert.equal((await noor.get('/api/me')).status, 401);
  assert.equal((await (await s.signIn('noor', 'مؤقتة-999')).get('/api/me')).data.user.mustChange, true);
});

test('teams: add, rename, set days, no duplicates', async () => {
  const made = await tech.post('/api/admin/teams', { name: 'الفريق التقني', days: [0, 1, 2, 3, 4] });
  assert.equal(made.status, 201);
  assert.equal((await tech.post('/api/admin/teams', { name: 'الفريق التقني', days: [0] })).status, 409);
  assert.equal((await tech.post('/api/admin/teams', { name: 'بلا أيام', days: [] })).status, 400);
  assert.equal((await tech.post('/api/admin/teams', { name: 'يوم غلط', days: [6] })).status, 400);
  assert.equal((await tech.patch(`/api/admin/teams/${made.data.id}`, { name: 'فريق الدعم', days: [5, 0, 0] })).status, 200);
  const { teams } = (await tech.get('/api/admin/teams')).data;
  assert.deepEqual(teams.find(team => team.id === made.data.id), { id: made.data.id, name: 'فريق الدعم', days: [0, 5], active: true, members: 0 });
  assert.equal((await tech.patch('/api/admin/teams/1', { active: false })).status, 409, 'a team with active members stays');
});

test('settings: a wrong time zone is refused', async () => {
  assert.equal((await tech.put('/api/admin/settings', { orgName: 'مؤسسة تجريبية', timeZone: 'Mars/Base' })).status, 400);
  assert.equal((await tech.put('/api/admin/settings', { orgName: 'مؤسسة تجريبية', timeZone: 'Asia/Riyadh' })).status, 200);
  assert.deepEqual((await tech.get('/api/admin/settings')).data, { orgName: 'مؤسسة تجريبية', timeZone: 'Asia/Riyadh' });
  assert.equal((await tech.get('/api/me')).data.org, 'مؤسسة تجريبية');
});

test('the audit log pages back in time', async () => {
  const first = (await tech.get('/api/admin/audit')).data;
  assert.ok(first.rows.some(row => row.action === 'user_created' && row.target === 'huda'));
  assert.ok(first.rows.some(row => row.action === 'settings_changed'));
  const older = (await tech.get(`/api/admin/audit?before=${first.rows.at(-1).id}`)).data;
  assert.ok(older.rows.every(row => row.id < first.rows.at(-1).id));
});

test('no other role reaches the accounts', async () => {
  for (const username of ['sara', 'manager', 'archivist', 'founder']) {
    const client = await s.signIn(username);
    assert.equal((await client.get('/api/admin/users')).status, 403, username);
    assert.equal((await client.post('/api/admin/users', await person('sneaky', { role: 'tech' }))).status, 403, username);
  }
});
