// Processor time of the heavy requests at 20 people, without the time spent in the database.
// The free plan of Cloudflare Workers allows 10 ms a request. `npm run measure`
import { createRequire } from 'node:module';
import { addDays, dayIndex, weekStart } from '../public/js/dates.js';
import { sha256Hex } from '../public/js/password.js';
import { createApp } from '../src/app.js';
import { hashSecret } from '../src/auth.js';
import { createBackup } from '../src/backup.js';
import { normalize } from '../src/search.js';
import { createD1, migrate } from '../trial/d1.js';
import { createR2 } from '../trial/r2.js';
import { migrations } from './migrations.js';

const PEOPLE = 20;
const NOW = Date.parse('2026-12-25T09:00:00Z');
const FIRST = '2026-11-28';
console.warn = () => {};
const db = createD1(await createRequire(import.meta.url)('sql.js/dist/sql-asm.js')());
migrate(db, migrations, 0);

const secret = await sha256Hex(new TextEncoder().encode('measure'));
const { hash, salt, rounds } = await hashSecret(secret);
await db.batch(['واحد', 'اثنان', 'ثلاثة'].map(name => db.prepare('INSERT INTO teams (name) VALUES (?)').bind(name)));
const roles = [...Array(PEOPLE).fill('registrar'), 'manager', 'archivist', 'founder', 'tech'];
await db.batch(roles.map((role, i) => db.prepare('INSERT INTO users (username, name, role, team_id, hash, salt, rounds, must_change, start_day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
  .bind(role === 'registrar' ? `person${i}` : role, `الشخص رقم ${i}`, role, role === 'registrar' ? 1 + i % 3 : null, hash, salt, rounds, FIRST, NOW)));
for (let day = FIRST; day <= '2026-12-24'; day = addDays(day, 1)) {
  if (dayIndex(day) === 6) continue;
  for (let person = 1; person <= PEOPLE; person++) {
    const title = 'زيارة موقع المشروع وفحص الأعمال';
    const entry = (await db.prepare(`INSERT INTO entries (user_id, team_id, day, week, status, notes, search, rev, op, submitted_at, created_at, updated_at, reviewed_by, reviewed_at)
      VALUES (?, ?, ?, ?, 'approved', 'ملاحظة قصيرة عن اليوم', ?, 1, ?, ?, ?, ?, ?, ?)`)
      .bind(person, 1 + (person - 1) % 3, day, weekStart(day), normalize(title), crypto.randomUUID(), NOW, NOW, NOW, PEOPLE + 1, NOW).run()).meta.last_row_id;
    await db.batch([0, 1, 2].map(at => db.prepare('INSERT INTO entry_items (entry_id, id, position, kind, title, detail, ref, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(entry, crypto.randomUUID(), at, at === 2 ? 'document' : 'task', title, 'فحص الأعمال مع المشرف وتسجيل الملاحظات في المحضر', at === 2 ? `${entry}/2026` : '', at === 2 ? 'محضر' : '')));
  }
}

let inDatabase = 0;
const timed = run => async (...args) => { const from = process.cpuUsage(); try { return await run(...args); } finally { const { user, system } = process.cpuUsage(from); inDatabase += user + system; } };
const wrap = statement => ({ ...statement, bind: (...values) => wrap(statement.bind(...values)), all: timed(statement.all), run: timed(statement.run), first: timed(statement.first) });
const env = { DB: { prepare: sql => wrap(db.prepare(sql)), batch: timed(db.batch) }, FILES: createR2(new Map()) };
const app = createApp({ clock: () => NOW, session: { read: request => request.headers.get('x-session'), headers: token => ({ 'x-session': token }) } });

const login = username => app.fetch(new Request('http://measure/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, secret }) }), env);
const token = (await login('founder')).headers.get('x-session');
const get = path => async () => {
  const response = await app.fetch(new Request(`http://measure${path}`, { headers: { 'x-session': token } }), env);
  if (!response.ok) throw new Error(`${path}: ${await response.text()}`);
  await response.arrayBuffer();
};

const jobs = {
  'sign in': async () => { if (!(await login('manager')).ok) throw new Error('login'); },
  'day, on screen': get('/api/reports/daily/2026-12-24'),
  'week, on screen': get('/api/reports/weekly/2026-12-19'),
  'week, Excel': get('/api/reports/weekly/2026-12-19/xlsx'),
  'week, print page': get('/api/reports/weekly/2026-12-19/print'),
  'month, on screen': get('/api/reports/monthly/2026-12'),
  'month, Excel': get('/api/reports/monthly/2026-12/xlsx'),
  'archive search': get(`/api/archive?q=${encodeURIComponent('موقع')}`),
  'backup': () => createBackup({ env, db: env.DB, now: NOW, today: '2026-12-25', user: null, settings: {} })
};
// Rounds over all jobs, not one job at a time, so that warming up does not weigh on the first one only.
const ROUNDS = 40;
const times = Object.fromEntries(Object.keys(jobs).map(name => [name, []]));
for (let round = 0; round < ROUNDS; round++) {
  for (const [name, job] of Object.entries(jobs)) {
    inDatabase = 0;
    const from = process.cpuUsage();
    await job();
    const { user, system } = process.cpuUsage(from);
    times[name].push((user + system - inDatabase) / 1000);
  }
}
console.table(Object.fromEntries(Object.entries(times).map(([name, [first, ...rest]]) => {
  rest.sort((a, b) => a - b);
  const at = share => +rest[Math.floor(rest.length * share)].toFixed(1);
  return [name, { 'first (ms)': +first.toFixed(1), 'middle (ms)': at(0.5), '9 of 10 under (ms)': at(0.9) }];
})));
