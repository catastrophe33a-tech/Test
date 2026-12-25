import { cleanUsername } from '../public/js/password.js';
import { bad, conflict, id, json, missing, readJson, text } from './http.js';
import { isDay, isZone } from '../public/js/dates.js';
import { hashSecret } from './auth.js';
import { logStatement } from './audit.js';

const ROLES = ['registrar', 'manager', 'archivist', 'founder', 'tech'];
const isUnique = error => /UNIQUE constraint/.test(error?.message);

async function listUsers(ctx) {
  const { results } = await ctx.db.prepare(`SELECT u.id, u.username, u.name, u.role, u.team_id AS teamId, t.name AS team, u.active, u.must_change AS mustChange,
      u.start_day AS startDay, u.end_day AS endDay, (SELECT MAX(seen_at) FROM sessions WHERE user_id = u.id) AS seenAt
    FROM users u LEFT JOIN teams t ON t.id = u.team_id ORDER BY u.active DESC, u.id`).all();
  return json({ users: results.map(user => ({ ...user, active: Boolean(user.active), mustChange: Boolean(user.mustChange) })) });
}

async function checkTeam(ctx, role, teamId) {
  if (role !== 'registrar') return null;
  const team = Number.isSafeInteger(teamId) && await ctx.db.prepare('SELECT id FROM teams WHERE id = ? AND active = 1').bind(teamId).first();
  if (!team) throw bad('اختر فريقاً لصاحب مهمة التسجيل.');
  return team.id;
}

function checkRole(role) {
  if (!ROLES.includes(role)) throw bad('اختر دور الحساب.');
  return role;
}

export function checkUsername(value) {
  const username = cleanUsername(typeof value === 'string' ? value : '');
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw bad('اسم المستخدم: من 3 إلى 32 حرفاً إنجليزياً أو رقماً، بلا مسافات.');
  return username;
}

export const checkName = value => text(value, 'الاسم', { min: 1, max: 80 });

async function createUser(ctx) {
  const body = await readJson(ctx.request);
  const username = checkUsername(body.username);
  const name = checkName(body.name);
  const role = checkRole(body.role);
  const teamId = await checkTeam(ctx, role, body.teamId);
  const startDay = body.startDay ?? ctx.today;
  if (!isDay(startDay)) throw bad('تاريخ بداية العمل غير صحيح.');
  const { hash, salt, rounds } = await hashSecret(body.secret);
  try {
    const [made] = await ctx.db.batch([
      ctx.db.prepare(`INSERT INTO users (username, name, role, team_id, hash, salt, rounds, must_change, start_day, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`).bind(username, name, role, teamId, hash, salt, rounds, startDay, ctx.now),
      logStatement(ctx, 'user_created', username, role)
    ]);
    return json({ id: made.meta.last_row_id }, { status: 201 });
  } catch (error) {
    if (isUnique(error)) throw conflict('اسم المستخدم مستعمل. اختر اسماً آخر.', 'taken');
    throw error;
  }
}

async function findUser(ctx) {
  const user = await ctx.db.prepare('SELECT * FROM users WHERE id = ?').bind(id(ctx.params.id)).first();
  if (!user) throw missing('الحساب غير موجود.');
  return user;
}

async function updateUser(ctx) {
  const user = await findUser(ctx);
  const body = await readJson(ctx.request);
  const next = {
    name: body.name === undefined ? user.name : checkName(body.name),
    role: body.role === undefined ? user.role : checkRole(body.role),
    active: body.active === undefined ? user.active : Number(Boolean(body.active)),
    startDay: user.start_day,
    endDay: user.end_day
  };
  next.teamId = next.role === user.role && body.teamId === undefined ? user.team_id : await checkTeam(ctx, next.role, body.teamId ?? user.team_id);
  if (user.active && !next.active) next.endDay = ctx.today;
  if (!user.active && next.active) Object.assign(next, { startDay: ctx.today, endDay: null });

  const changes = [];
  if (next.name !== user.name) changes.push(`الاسم: ${next.name}`);
  if (next.role !== user.role) changes.push(`الدور: ${user.role} ← ${next.role}`);
  if (next.teamId !== user.team_id) changes.push(`الفريق: ${next.teamId ?? '-'}`);
  if (next.active !== user.active) changes.push(next.active ? 'تفعيل' : 'تعطيل');
  const endSessions = !next.active || next.role !== user.role;

  // The condition sits in the update itself, so two changes at once cannot remove the last technical manager.
  const losesTech = user.role === 'tech' && user.active && (next.role !== 'tech' || !next.active);
  const [updated] = await ctx.db.batch([
    ctx.db.prepare(`UPDATE users SET name = ?, role = ?, team_id = ?, active = ?, start_day = ?, end_day = ? WHERE id = ?
      ${losesTech ? "AND EXISTS (SELECT 1 FROM users other WHERE other.role = 'tech' AND other.active = 1 AND other.id <> users.id)" : ''}`)
      .bind(next.name, next.role, next.teamId, next.active, next.startDay, next.endDay, user.id),
    logStatement(ctx, 'user_changed', user.username, changes.join('، '), { sql: 'changes() > 0', binds: [] })
  ]);
  if (!updated.meta.changes) throw conflict('هذا آخر حساب مدير تقني. أنشئ حساباً تقنياً آخر أولاً.', 'last_tech');
  if (endSessions) await ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  return json({ ok: true });
}

async function resetPassword(ctx) {
  const user = await findUser(ctx);
  const { secret } = await readJson(ctx.request);
  const { hash, salt, rounds } = await hashSecret(secret);
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET hash = ?, salt = ?, rounds = ?, must_change = 1 WHERE id = ?').bind(hash, salt, rounds, user.id),
    ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    ctx.db.prepare('DELETE FROM login_attempts WHERE username = ?').bind(user.username),
    logStatement(ctx, 'password_reset', user.username)
  ]);
  return json({ ok: true });
}

const showTeam = team => ({
  id: team.id, name: team.name, days: team.expected_days.split(',').map(Number), active: Boolean(team.active), members: team.members
});

async function listTeams(ctx) {
  const { results } = await ctx.db.prepare(`SELECT t.*, (SELECT COUNT(*) FROM users WHERE team_id = t.id AND active = 1) AS members
    FROM teams t ORDER BY t.active DESC, t.id`).all();
  return json({ teams: results.map(showTeam) });
}

function checkDays(days) {
  if (!Array.isArray(days) || !days.length || !days.every(day => Number.isInteger(day) && day >= 0 && day <= 5)) {
    throw bad('اختر يوماً واحداً على الأقل من السبت إلى الخميس.');
  }
  return [...new Set(days)].sort().join(',');
}

async function saveTeam(ctx, run, action, name, detail) {
  try {
    const [result] = await ctx.db.batch([run, logStatement(ctx, action, name, detail)]);
    return result;
  } catch (error) {
    if (isUnique(error)) throw conflict('يوجد فريق بهذا الاسم.', 'taken');
    throw error;
  }
}

async function createTeam(ctx) {
  const body = await readJson(ctx.request);
  const name = text(body.name, 'اسم الفريق', { min: 1, max: 60 });
  const days = checkDays(body.days);
  const made = await saveTeam(ctx, ctx.db.prepare('INSERT INTO teams (name, expected_days) VALUES (?, ?)').bind(name, days), 'team_created', name, days);
  return json({ id: made.meta.last_row_id }, { status: 201 });
}

async function updateTeam(ctx) {
  const team = await ctx.db.prepare(`SELECT t.*, (SELECT COUNT(*) FROM users WHERE team_id = t.id AND active = 1) AS members FROM teams t WHERE id = ?`)
    .bind(id(ctx.params.id)).first();
  if (!team) throw missing('الفريق غير موجود.');
  const body = await readJson(ctx.request);
  const name = body.name === undefined ? team.name : text(body.name, 'اسم الفريق', { min: 1, max: 60 });
  const days = body.days === undefined ? team.expected_days : checkDays(body.days);
  const active = body.active === undefined ? team.active : Number(Boolean(body.active));
  if (!active && team.members) throw conflict('في هذا الفريق حسابات فعّالة. انقلها أو عطّلها أولاً.', 'has_members');
  await saveTeam(ctx, ctx.db.prepare('UPDATE teams SET name = ?, expected_days = ?, active = ? WHERE id = ?').bind(name, days, active, team.id), 'team_changed', name, days);
  return json({ ok: true });
}

async function getSettings(ctx) {
  return json({ orgName: ctx.settings.org_name, timeZone: ctx.settings.time_zone });
}

async function putSettings(ctx) {
  const body = await readJson(ctx.request);
  const orgName = text(body.orgName, 'اسم المؤسسة', { min: 1, max: 80 });
  if (!isZone(body.timeZone)) throw bad('المنطقة الزمنية غير معروفة.');
  const put = (key, value) => ctx.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, value);
  await ctx.db.batch([
    put('org_name', orgName), put('time_zone', body.timeZone), logStatement(ctx, 'settings_changed', orgName, body.timeZone)
  ]);
  return json({ ok: true });
}

const AUDIT_PAGE = 50;

async function listAudit(ctx) {
  const before = Number(ctx.query.get('before')) || Number.MAX_SAFE_INTEGER;
  const { results } = await ctx.db.prepare('SELECT id, at, user_name AS user, role, action, target, detail FROM audit_log WHERE id < ? ORDER BY id DESC LIMIT ?')
    .bind(before, AUDIT_PAGE + 1).all();
  return json({ rows: results.slice(0, AUDIT_PAGE), more: results.length > AUDIT_PAGE });
}

const tech = ['tech'];
export const adminRoutes = [
  { method: 'GET', path: '/api/admin/users', roles: tech, run: listUsers },
  { method: 'POST', path: '/api/admin/users', roles: tech, run: createUser },
  { method: 'PATCH', path: '/api/admin/users/:id', roles: tech, run: updateUser },
  { method: 'POST', path: '/api/admin/users/:id/reset', roles: tech, run: resetPassword },
  { method: 'GET', path: '/api/admin/teams', roles: tech, run: listTeams },
  { method: 'POST', path: '/api/admin/teams', roles: tech, run: createTeam },
  { method: 'PATCH', path: '/api/admin/teams/:id', roles: tech, run: updateTeam },
  { method: 'GET', path: '/api/admin/settings', roles: tech, run: getSettings },
  { method: 'PUT', path: '/api/admin/settings', roles: tech, run: putSettings },
  { method: 'GET', path: '/api/admin/audit', roles: tech, run: listAudit }
];
