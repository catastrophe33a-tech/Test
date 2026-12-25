import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestHarness } from 'wrangler';
import { stretch } from '../public/js/password.js';
import { hashSecret } from '../src/auth.js';

export const PASSWORD = 'كلمة سر طويلة 7';
const secrets = new Map();
export async function secretFor(username, password = PASSWORD) {
  const key = `${username} ${password}`;
  if (!secrets.has(key)) secrets.set(key, stretch(username, password));
  return secrets.get(key);
}

// Thursday 26 November 2026, noon in Baghdad.
export const THURSDAY = Date.parse('2026-11-26T09:00:00Z');
export const WEEK = '2026-11-21';

const people = [
  // id, username, name, role, team
  [1, 'sara', 'سارة كريم', 'registrar', 1],
  [2, 'ali', 'علي حسن', 'registrar', 1],
  [3, 'noor', 'نور محمد', 'registrar', 2],
  [4, 'manager', 'المدير', 'manager', null],
  [5, 'archivist', 'المؤرشف', 'archivist', null],
  [6, 'founder', 'المؤسس', 'founder', null],
  [7, 'tech', 'المدير التقني', 'tech', null]
];

export async function startServer() {
  const server = createTestHarness({
    root: new URL('..', import.meta.url).pathname,
    workers: [{
      config: {
        name: 'archive-test',
        main: 'test/worker.js',
        compatibility_date: '2026-12-01',
        send_metrics: false,
        d1_databases: [
          { binding: 'DB', database_name: 'archive', database_id: 'one', migrations_dir: 'migrations' },
          { binding: 'DB2', database_name: 'copy', database_id: 'two', migrations_dir: 'migrations' }
        ],
        r2_buckets: [{ binding: 'FILES', bucket_name: 'archive-files' }]
      }
    }]
  });
  await server.listen();
  const worker = server.getWorker();
  await worker.applyD1Migrations('DB');
  await worker.applyD1Migrations('DB2');
  const env = await worker.getEnv();

  const state = { now: THURSDAY };
  const at = when => { state.now = typeof when === 'number' ? when : Date.parse(when); };

  await env.DB.batch([
    env.DB.prepare("INSERT INTO teams (id, name) VALUES (1, 'الفريق الميداني'), (2, 'الفريق الإعلامي')"),
    ...await Promise.all(people.map(async ([id, username, name, role, team]) => {
      const { hash, salt, rounds } = await hashSecret(await secretFor(username));
      return env.DB.prepare(`INSERT INTO users (id, username, name, role, team_id, hash, salt, rounds, must_change, start_day, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '2026-11-01', 0)`).bind(id, username, name, role, team, hash, salt, rounds);
    }))
  ]);

  async function call(method, path, body, { cookie, headers = {} } = {}) {
    const init = { method, headers: { 'x-test-now': String(state.now), ...headers }, redirect: 'manual' };
    if (cookie) init.headers.cookie = cookie;
    if (body instanceof Uint8Array) init.body = body;
    else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers['content-type'] = 'application/json';
    }
    const response = await server.fetch(path, init);
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json() : new Uint8Array(await response.arrayBuffer());
    return { status: response.status, data, headers: response.headers };
  }

  function client(cookie) {
    const bound = method => (path, body, headers) => call(method, path, body, { cookie, headers });
    return { cookie, get: path => call('GET', path, undefined, { cookie }), post: bound('POST'), put: bound('PUT'), patch: bound('PATCH'), del: bound('DELETE') };
  }

  async function signIn(username, password = PASSWORD) {
    const response = await call('POST', '/api/login', { username, secret: await secretFor(username, password) });
    if (response.status !== 200) throw new Error(`sign in ${username}: ${response.status} ${JSON.stringify(response.data)}`);
    return client(response.headers.get('set-cookie').split(';')[0]);
  }

  return { server, worker, env, db: env.DB, call, client, signIn, at, state, visitor: client(), close: () => server.close() };
}

let itemCount = 0;
export const item = (title, more = {}) => ({ id: `made-${String(++itemCount).padStart(6, '0')}`, kind: 'task', title, ...more });

// Writes a day for a registrar and takes it as far as `until`: draft, pending, returned or approved.
export async function register(registrar, manager, day, until = 'approved', items = [item(`عمل يوم ${day}`)], notes = '') {
  const saved = await registrar.put(`/api/my/entries/${day}`, { rev: 0, items, notes, submit: until !== 'draft' });
  if (saved.status !== 200) throw new Error(`register ${day}: ${JSON.stringify(saved.data)}`);
  const { id, rev } = saved.data.entry;
  if (until === 'returned') await manager.post(`/api/entries/${id}/return`, { rev, note: 'يحتاج تفاصيل' });
  if (until === 'approved') await manager.post(`/api/entries/${id}/approve`, { rev });
  return saved.data.entry;
}

// Reads the file with openpyxl, a separate program, so the writer is not judged by itself.
export function readWorkbook(bytes) {
  const path = join(mkdtempSync(join(tmpdir(), 'xlsx-')), 'a.xlsx');
  writeFileSync(path, bytes);
  const code = `import openpyxl,json,sys
wb=openpyxl.load_workbook(sys.argv[1])
print(json.dumps([{"name":w.title,"rtl":bool(w.sheet_view.rightToLeft),"rows":[[c.value for c in r] for r in w.iter_rows()],"types":[[c.data_type for c in r] for r in w.iter_rows()],"formats":[[c.number_format for c in r] for r in w.iter_rows()]} for w in wb]))`;
  return JSON.parse(execFileSync('python3', ['-I', '-c', code, path], { encoding: 'utf8' }));
}
