// The trial page: the same server code and the same screens, with the server running inside the page.
import { platform } from '../public/js/platform.js';
import { sha256Hex } from '../public/js/password.js';
import { ACCOUNTS, PEOPLE, seedSample } from '../scripts/sample.js';
import { createApp } from '../src/app.js';
import { runJobs } from '../src/jobs.js';
import { createD1, migrate } from './d1.js';
import { showPage } from './viewer.js';
import { createR2 } from './r2.js';
import migrations from './schema.js';
import { openStore } from './store.js';

const HOUR = 3600e3;
const status = document.querySelector('.loading');
const say = text => { status.textContent = text; };

// The key of each sample account. It opens nothing outside this page.
const secretOf = username => sha256Hex(new TextEncoder().encode(`trial:${username}`));

// Which account this tab uses. Each tab can use another one.
const tab = {
  token: '',
  read() { try { this.token = sessionStorage.getItem('archive-trial') ?? ''; } catch { /* stays in memory */ } },
  write(token) { this.token = token; try { sessionStorage.setItem('archive-trial', token); } catch { /* stays in memory */ } }
};

const app = createApp({ session: { read: request => request.headers.get('x-session') || undefined, headers: token => ({ 'x-session': token }) } });

async function start(kept) {
  say('جارٍ تحميل قاعدة البيانات…');
  const SQL = await globalThis.initSqlJs();
  const store = await openStore('archive-trial');
  const env = { DB: createD1(SQL), FILES: createR2(store) };
  let version; // of the database this tab holds

  async function save() {
    version = crypto.randomUUID();
    await store.set('state', { version, done: migrations.length, bytes: env.DB.bytes() });
    await store.set('version', version);
  }

  async function fill() {
    await store.clear();
    env.DB.replace();
    migrate(env.DB, migrations, 0);
    const secrets = Object.fromEntries(await Promise.all(PEOPLE.map(async ({ username }) => [username, await secretOf(username)])));
    await seedSample(env, Date.now(), secrets, part => say(`جارٍ تجهيز البيانات التجريبية… ${Math.round(part * 100)}%`));
    await save();
  }

  async function open() {
    const state = await store.get('state');
    if (!state) return fill();
    env.DB.replace(state.bytes);
    version = state.version;
    // Before the fourth migration the sample was tasks and documents. A fresh sample shows the daily reports.
    if (state.done < 4) return fill();
    if (state.done < migrations.length) { migrate(env.DB, migrations, state.done); await save(); }
    // The sample technical manager was named ياسر until the owner named him أمير. What was typed stays.
    const before = env.DB.total();
    await env.DB.prepare("UPDATE users SET name = 'أمير' WHERE username = 'tech' AND name = 'ياسر'").run();
    if (env.DB.total() !== before) await save();
  }

  // One request at a time, on the newest data. Another tab of this page may have changed it.
  let last = Promise.resolve();
  const locks = await (async () => navigator.locks.request('archive-trial-check', () => navigator.locks))().catch(() => null);
  const across = work => locks ? locks.request('archive-trial', work) : work();
  const alone = work => {
    const next = last.then(() => across(work));
    last = next.catch(() => {});
    return next;
  };
  const onNewest = work => alone(async () => {
    if (await store.get('version') !== version) await open();
    const before = env.DB.total();
    try { return await work(); } finally { if (env.DB.total() !== before) await save(); }
  });

  platform.request = (path, { method = 'GET', headers, body } = {}) => onNewest(async () => {
    const all = new Headers(headers);
    all.set('x-session', tab.token);
    const response = await app.fetch({ method, url: `https://trial.invalid${path}`, headers: all, body, text: async () => body ?? '' }, env);
    if (response.headers.has('x-session')) tab.write(response.headers.get('x-session'));
    return response;
  });

  // The offline copy for one person offers only their role's account, named in the page as ONLY_ROLE.
  const only = globalThis.ONLY_ROLE;
  platform.accounts = await Promise.all(ACCOUNTS.filter(account => !only || account.role === only).map(async account => ({ ...account, secret: await secretOf(account.username) })));
  platform.reset = async () => {
    await alone(fill);
    tab.write('');
    location.hash = '';
    document.dispatchEvent(new Event('visibilitychange')); // the screens ask who is signed in, and nobody is
  };
  platform.open = async (url, { name, type }) => {
    const response = await platform.request(url);
    if (!response.ok) throw new Error((await response.json()).error);
    const bytes = new Uint8Array(await response.arrayBuffer());
    await showPage({ bytes, name, type, mime: response.headers.get('content-type') });
  };

  tab.read();
  await alone(open);
  // In place of the hourly run on the server.
  const jobs = () => onNewest(async () => { for (let i = 0; i < 8; i++) if (!(await runJobs(env, Date.now())).length) return; });
  say('جارٍ تجهيز التقارير…');
  await jobs();
  setInterval(() => jobs().catch(console.error), HOUR);

  // Text that was typed and not sent stays when a new version of this page is published.
  const { unsent } = await import('../public/js/screens/registrar.js');
  for (const [key, form] of kept?.unsent ?? []) unsent.set(key, form);
  globalThis.claude?.hot?.snapshot(() => ({ unsent: [...unsent] }));
  await import('../public/js/app.js');
}

const failed = error => {
  console.error(error);
  say('تعذّر تشغيل النسخة التجريبية في هذا المتصفح. حدّث الصفحة، أو افتحها في Chrome.');
};
const hot = globalThis.claude?.hot;
if (hot?.ready) hot.ready(kept => start(kept).catch(failed));
else start(hot?.data).catch(failed);
