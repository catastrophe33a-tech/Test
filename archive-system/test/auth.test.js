import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, secretFor, startServer, THURSDAY } from './helpers.js';
import { stretch, temporaryPassword } from '../public/js/password.js';
import { firstAccount } from '../scripts/first-account.js';

let s;
before(async () => { s = await startServer(); });
beforeEach(() => s.at(THURSDAY));
after(() => s.close());

const login = async (username, password = PASSWORD) =>
  s.visitor.post('/api/login', { username, secret: await secretFor(username.toLowerCase().trim(), password) });

test('the browser part of the hash depends on the username and the password', async () => {
  const one = await stretch('sara', PASSWORD);
  assert.match(one, /^[0-9a-f]{64}$/);
  assert.equal(await stretch(' Sara ', PASSWORD), one);
  assert.notEqual(await stretch('ali', PASSWORD), one);
  assert.notEqual(await stretch('sara', 'شيء آخر طويل'), one);
  const temporary = temporaryPassword();
  assert.ok(temporary.length >= 12);
  assert.notEqual(temporaryPassword(), temporary);
});

test('a right password opens a session in a locked-down cookie', async () => {
  const response = await login('sara');
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  for (const part of ['__Host-session=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(cookie.includes(part), part);
  const me = await s.client(cookie.split(';')[0]).get('/api/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.user.name, 'سارة كريم');
  assert.equal(me.data.user.role, 'registrar');
  assert.equal(me.data.today, '2026-11-26');
  assert.equal(JSON.stringify(me.data).includes('hash'), false);
});

test('the username ignores letter case and spaces', async () => {
  assert.equal((await login(' SARA ')).status, 200);
});

test('a wrong password and an unknown username look the same', async () => {
  const wrong = await login('ali', 'ليست كلمة السر');
  const unknown = await login('nobody', 'ليست كلمة السر');
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(wrong.data, unknown.data);
});

test('five failures lock the username for 15 minutes, known or not', async () => {
  for (const name of ['noor', 'ghost']) {
    for (let i = 0; i < 5; i++) assert.equal((await login(name, 'خطأ خطأ خطأ')).status, 401);
    assert.equal((await login(name, 'خطأ خطأ خطأ')).status, 429, name);
  }
  assert.equal((await login('noor')).status, 429);
  s.at(THURSDAY + 14 * 60e3);
  assert.equal((await login('noor')).status, 429);
  s.at(THURSDAY + 15 * 60e3 + 1);
  assert.equal((await login('noor')).status, 200);
});

test('a session ends after 12 hours without use and lasts while used', async () => {
  const sara = await s.signIn('sara');
  s.at(THURSDAY + 8 * 3600e3);
  assert.equal((await sara.get('/api/me')).status, 200);
  s.at(THURSDAY + 19 * 3600e3);
  assert.equal((await sara.get('/api/me')).status, 200);
  s.at(THURSDAY + 32 * 3600e3);
  assert.equal((await sara.get('/api/me')).status, 401);
});

test('logout ends the session on the server', async () => {
  const sara = await s.signIn('sara');
  assert.equal((await sara.post('/api/logout')).status, 200);
  assert.equal((await sara.get('/api/me')).status, 401);
});

test('a first login must change the password, and the change ends other sessions', async () => {
  await s.db.prepare("UPDATE users SET must_change = 1 WHERE username = 'ali'").run();
  const phone = await s.signIn('ali');
  const laptop = await s.signIn('ali');
  assert.equal((await phone.get('/api/me')).data.user.mustChange, true);
  assert.equal((await phone.get('/api/notifications')).status, 403);
  const next = 'كلمة جديدة وطويلة';
  const current = await secretFor('ali');
  assert.equal((await phone.post('/api/password', { current: await secretFor('ali', 'خطأ'), next: await secretFor('ali', next) })).status, 400);
  assert.equal((await phone.post('/api/password', { current, next: current })).status, 400);
  const changed = await phone.post('/api/password', { current, next: await secretFor('ali', next) });
  assert.equal(changed.status, 200);
  assert.equal((await laptop.get('/api/me')).status, 401);
  assert.equal((await phone.get('/api/me')).status, 401);
  const renewed = s.client(changed.headers.get('set-cookie').split(';')[0]);
  assert.equal((await renewed.get('/api/me')).data.user.mustChange, false);
  assert.equal((await login('ali')).status, 401);
  assert.equal((await login('ali', next)).status, 200);
});

test('a write from another site is refused', async () => {
  const sara = await s.signIn('sara');
  assert.equal((await sara.post('/api/logout', undefined, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await sara.post('/api/logout', undefined, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await sara.get('/api/me')).status, 200);
});

test('bad input gives a clear refusal, not a crash', async () => {
  assert.equal((await s.visitor.post('/api/login', { username: 'sara', secret: PASSWORD })).status, 400);
  assert.equal((await s.visitor.post('/api/login', null)).status, 400);
  assert.equal((await s.visitor.post('/api/login', { username: { a: 1 }, secret: [] })).status, 400);
  assert.equal((await s.visitor.get('/api/nothing')).status, 404);
  assert.equal((await s.visitor.get('/api/login')).status, 405);
});

test('the audit log records logins and cannot be changed', async () => {
  const { results } = await s.db.prepare("SELECT action, target FROM audit_log WHERE action IN ('login', 'login_failed', 'locked')").all();
  assert.ok(results.some(row => row.action === 'login'));
  assert.ok(results.some(row => row.action === 'login_failed' && row.target === 'ghost'));
  assert.ok(results.some(row => row.action === 'locked' && row.target === 'noor'));
  await assert.rejects(s.db.prepare("UPDATE audit_log SET action = 'x'").run(), /audit_log/);
  await assert.rejects(s.db.prepare('DELETE FROM audit_log').run(), /audit_log/);
});

test('the first technical manager is made once, and only when there is none', async () => {
  const { sql, password } = await firstAccount({ username: ' Boss ', name: "مدير 'التقنية'", now: THURSDAY });
  assert.ok(!sql.includes(password), 'the password is not in what is sent');
  assert.equal((await s.db.prepare(sql).run()).meta.changes, 0, 'there is one already');
  await s.db.prepare("UPDATE users SET role = 'founder' WHERE username = 'tech'").run();
  assert.equal((await s.db.prepare(sql).run()).meta.changes, 1);
  const boss = await s.signIn('boss', password);
  const { user } = (await boss.get('/api/me')).data;
  assert.deepEqual([user.name, user.role, user.mustChange], ["مدير 'التقنية'", 'tech', true]);
  await assert.rejects(firstAccount({ username: 'لا يصلح', name: 'x', now: THURSDAY }));
});
