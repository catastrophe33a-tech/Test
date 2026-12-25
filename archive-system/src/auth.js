import { toHex, cleanUsername } from '../public/js/password.js';
import { HttpError, bad, json, readJson } from './http.js';
import { logStatement } from './audit.js';

// Together with the 600,000 rounds in the browser. Kept low because the free plan allows 10 ms per request.
const SERVER_ROUNDS = 20000;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60e3;
// From one place: enough for an office behind one address to mistype now and then, too few to guess usernames.
const ADDRESS_MAX = 30;
const ADDRESS_WINDOW = 15 * 60e3;
const BLOCK_MS = 15 * 60e3;
export const IDLE_MS = 12 * 3600e3;
const TOUCH_MS = 5 * 60e3;

const fromHex = hex => Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
const randomHex = size => toHex(crypto.getRandomValues(new Uint8Array(size)));
const isSecret = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

async function derive(secret, salt, rounds) {
  const key = await crypto.subtle.importKey('raw', fromHex(secret), 'PBKDF2', false, ['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: rounds }, key, 256));
}

export async function hashSecret(secret) {
  if (!isSecret(secret)) throw bad('كلمة المرور لم تصل بصورة صحيحة. حدّث الصفحة وحاول من جديد.');
  const salt = randomHex(16);
  return { hash: await derive(secret, salt, SERVER_ROUNDS), salt, rounds: SERVER_ROUNDS };
}

const NOBODY = { hash: '0'.repeat(64), salt: '0'.repeat(32), rounds: SERVER_ROUNDS };

async function matches(secret, stored) {
  const given = await derive(secret, stored.salt, stored.rounds);
  let difference = 0;
  for (let i = 0; i < given.length; i++) difference |= given.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  return difference === 0;
}

const hashToken = async token => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));

// How the token travels. The trial page swaps this, because a page cannot set cookies on its own requests.
const COOKIE = '__Host-session';
export const cookieSession = {
  read: request => (request.headers.get('cookie') || '').split(/;\s*/).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1),
  headers: token => ({ 'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict${token ? '' : '; Max-Age=0'}` })
};

// Settings and the signed-in person, in one round trip.
export async function loadContext(db, token, now) {
  const [settings, session] = await db.batch([
    db.prepare('SELECT key, value FROM settings'),
    db.prepare(`SELECT s.token_hash, s.seen_at, u.id, u.username, u.name, u.role, u.team_id, u.must_change, u.start_day, u.end_day
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.seen_at > ? AND u.active = 1`).bind(token ? await hashToken(token) : '', now - IDLE_MS)
  ]);
  const user = session.results[0] ?? null;
  if (user && now - user.seen_at > TOUCH_MS) {
    await db.prepare('UPDATE sessions SET seen_at = ? WHERE token_hash = ?').bind(now, user.token_hash).run();
  }
  return { settings: Object.fromEntries(settings.results.map(row => [row.key, row.value])), user };
}

async function openSession(ctx, userId) {
  const token = randomHex(32);
  return {
    token,
    statement: ctx.db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, seen_at) VALUES (?, ?, ?, ?)')
      .bind(await hashToken(token), userId, ctx.now, ctx.now)
  };
}

const minutesLeft = (until, now) => Math.max(1, Math.ceil((until - now) / 60e3));
const locked = (until, now) => new HttpError(429, 'locked', `محاولات كثيرة غير صحيحة. انتظر ${minutesLeft(until, now)} دقيقة ثم حاول من جديد.`, { until });
const blocked = (until, now) => new HttpError(429, 'blocked', `محاولات دخول كثيرة غير صحيحة من هذا الجهاز أو الشبكة. انتظر ${minutesLeft(until, now)} دقيقة ثم حاول من جديد.`, { until });

// Where a request comes from, as Cloudflare reports it, kept only as a SHA-256. Empty where nobody reports it, as on the trial page.
const addressOf = async request => {
  const raw = request.headers.get('cf-connecting-ip');
  return raw ? hashToken(`address:${raw}`) : '';
};

const visitor = ctx => ({ ...ctx, user: { name: 'زائر', role: 'visitor' } });

// A note to every active technical manager, written only if the lock was set by this very request.
const tellTech = (ctx, body, guard) => ctx.db.prepare(`INSERT INTO notifications (user_id, body, link, created_at)
  SELECT id, ?, 'log', ? FROM users WHERE role = 'tech' AND active = 1 AND ${guard.sql}`).bind(body, ctx.now, ...guard.binds);

/** One more failure for a username. The count starts again after a lock has run out. Returns the statements. */
function countFailure(ctx, username) {
  const { db, now } = ctx;
  const justLocked = { sql: 'EXISTS (SELECT 1 FROM login_attempts WHERE username = ? AND locked_until = ?)', binds: [username, now + LOCK_MS] };
  return [
    db.prepare(`INSERT INTO login_attempts (username, failed, locked_until, updated_at) VALUES (?1, 1, 0, ?2)
      ON CONFLICT (username) DO UPDATE SET
        locked_until = CASE WHEN failed + 1 >= ${MAX_FAILURES} THEN ?2 + ${LOCK_MS} ELSE 0 END,
        failed = CASE WHEN failed + 1 >= ${MAX_FAILURES} THEN 0 ELSE failed + 1 END,
        updated_at = ?2
      RETURNING locked_until`).bind(username, now),
    logStatement(visitor(ctx), 'locked', username, '', justLocked),
    tellTech(ctx, `أُوقف الدخول باسم ${username} لمدة 15 دقيقة بعد ${MAX_FAILURES} محاولات خاطئة.`, justLocked)
  ];
}

/** One more failure from an address. More than ADDRESS_MAX in ADDRESS_WINDOW blocks it for BLOCK_MS. */
function countAddress(ctx, address) {
  const { db, now } = ctx;
  const justBlocked = { sql: 'EXISTS (SELECT 1 FROM login_addresses WHERE address = ? AND blocked_until = ?)', binds: [address, now + BLOCK_MS] };
  return [
    db.prepare(`INSERT INTO login_addresses (address, failed, since, blocked_until, updated_at) VALUES (?1, 1, ?2, 0, ?2)
      ON CONFLICT (address) DO UPDATE SET
        failed = CASE WHEN since <= ?2 - ${ADDRESS_WINDOW} OR blocked_until > 0 THEN 1 ELSE failed + 1 END,
        since = CASE WHEN since <= ?2 - ${ADDRESS_WINDOW} OR blocked_until > 0 THEN ?2 ELSE since END,
        blocked_until = CASE WHEN since > ?2 - ${ADDRESS_WINDOW} AND blocked_until = 0 AND failed + 1 >= ${ADDRESS_MAX} THEN ?2 + ${BLOCK_MS} ELSE 0 END,
        updated_at = ?2`).bind(address, now),
    logStatement(visitor(ctx), 'address_blocked', '', `${ADDRESS_MAX} محاولة خاطئة خلال 15 دقيقة`, justBlocked),
    tellTech(ctx, `أُوقف الدخول من جهاز أو شبكة واحدة لمدة 15 دقيقة بعد ${ADDRESS_MAX} محاولة خاطئة بأسماء مختلفة. راجع سجل العمليات.`, justBlocked)
  ];
}

async function login(ctx) {
  const body = await readJson(ctx.request);
  if (typeof body.username !== 'string' || !isSecret(body.secret)) throw bad('اكتب اسم المستخدم وكلمة المرور.');
  const username = cleanUsername(body.username).slice(0, 64);
  const { db, now } = ctx;
  const address = await addressOf(ctx.request);

  const [attempts, place, found] = await db.batch([
    db.prepare('SELECT locked_until FROM login_attempts WHERE username = ?').bind(username),
    db.prepare('SELECT blocked_until FROM login_addresses WHERE address = ?').bind(address),
    db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').bind(username)
  ]);
  // Checked before the slow hash, so a blocked place costs the server almost nothing.
  const placeUntil = place.results[0]?.blocked_until ?? 0;
  if (placeUntil > now) throw blocked(placeUntil, now);
  const until = attempts.results[0]?.locked_until ?? 0;
  if (until > now) throw locked(until, now);

  const user = found.results[0];
  if (!await matches(body.secret, user ?? NOBODY) || !user) {
    await db.batch([
      ...countFailure(ctx, username),
      ...(address ? countAddress(ctx, address) : []),
      logStatement(visitor(ctx), 'login_failed', username)
    ]);
    throw new HttpError(401, 'wrong_login', 'اسم المستخدم أو كلمة المرور غير صحيحة.');
  }

  const { token, statement } = await openSession(ctx, user.id);
  await db.batch([
    db.prepare('DELETE FROM login_attempts WHERE username = ?').bind(username),
    statement,
    logStatement({ ...ctx, user }, 'login', user.username)
  ]);
  return json({ role: user.role, mustChange: Boolean(user.must_change) }, { headers: ctx.session.headers(token) });
}

async function logout(ctx) {
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(ctx.user.token_hash),
    logStatement(ctx, 'logout', ctx.user.username)
  ]);
  return json({ ok: true }, { headers: ctx.session.headers('') });
}

/** Checks the signed-in person's own password again. Wrong ones count like failed sign-ins; the fifth ends every session of that account. */
export async function checkOwnPassword(ctx, secret) {
  if (!isSecret(secret)) throw bad('كلمة المرور لم تصل بصورة صحيحة. حدّث الصفحة وحاول من جديد.');
  const { db, now, user } = ctx;
  const stored = await db.prepare('SELECT hash, salt, rounds FROM users WHERE id = ?').bind(user.id).first();
  if (await matches(secret, stored)) return;
  const [counted] = await db.batch([...countFailure(ctx, user.username), logStatement(ctx, 'password_wrong', user.username)]);
  const until = counted.results[0].locked_until;
  if (until > now) {
    await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
    throw new HttpError(401, 'signed_out', `كلمة المرور خاطئة ${MAX_FAILURES} مرات، فخرجت من النظام. انتظر ${minutesLeft(until, now)} دقيقة ثم ادخل من جديد.`);
  }
  throw bad('كلمة المرور الحالية غير صحيحة.', 'wrong_password');
}

async function changePassword(ctx) {
  const { current, next } = await readJson(ctx.request);
  if (!isSecret(current) || !isSecret(next)) throw bad('كلمة المرور لم تصل بصورة صحيحة. حدّث الصفحة وحاول من جديد.');
  await checkOwnPassword(ctx, current);
  if (current === next) throw bad('اختر كلمة مرور جديدة تختلف عن الحالية.', 'same_password');
  const { hash, salt, rounds } = await hashSecret(next);
  const { token, statement } = await openSession(ctx, ctx.user.id);
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET hash = ?, salt = ?, rounds = ?, must_change = 0 WHERE id = ?').bind(hash, salt, rounds, ctx.user.id),
    ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(ctx.user.id),
    ctx.db.prepare('DELETE FROM login_attempts WHERE username = ?').bind(ctx.user.username),
    statement,
    logStatement(ctx, 'password_changed', ctx.user.username)
  ]);
  return json({ ok: true }, { headers: ctx.session.headers(token) });
}

async function me(ctx) {
  const { user, settings } = ctx;
  const row = await ctx.db.prepare(`SELECT (SELECT COUNT(*) FROM notifications WHERE user_id = ?1 AND read_at IS NULL) AS unread,
    (SELECT name FROM teams WHERE id = ?2) AS team`).bind(user.id, user.team_id).first();
  return json({
    user: { id: user.id, username: user.username, name: user.name, role: user.role, team: row.team, mustChange: Boolean(user.must_change) },
    org: settings.org_name, zone: settings.time_zone, today: ctx.today, unread: row.unread
  });
}

async function notifications(ctx) {
  const { results } = await ctx.db.prepare('SELECT id, body, link, created_at AS at, read_at IS NOT NULL AS read FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .bind(ctx.user.id).all();
  return json({ notifications: results });
}

async function readNotifications(ctx) {
  await ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').bind(ctx.now, ctx.user.id).run();
  return json({ ok: true });
}

// `early` routes stay open to a person who still has to change a temporary password.
export const authRoutes = [
  { method: 'POST', path: '/api/login', roles: null, run: login },
  { method: 'POST', path: '/api/logout', roles: 'any', early: true, run: logout },
  { method: 'GET', path: '/api/me', roles: 'any', early: true, run: me },
  { method: 'POST', path: '/api/password', roles: 'any', early: true, run: changePassword },
  { method: 'GET', path: '/api/notifications', roles: 'any', run: notifications },
  { method: 'POST', path: '/api/notifications/read', roles: 'any', run: readNotifications }
];
