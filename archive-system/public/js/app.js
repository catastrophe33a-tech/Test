import { html, render, useEffect, useState } from '../vendor/preact-htm.js';
import { get, onSignedOut, post } from './api.js';
import { isDay, isFriday, isMonth, weekStart } from './dates.js';
import { ROLES } from './labels.js';
import { Empty, Icon, Problem, Title, Toast } from './ui.js';
import { Account, FirstPassword, Login } from './screens/account.js';
import { Backups, Log, Settings, Teams, Users } from './screens/admin.js';
import { Archive } from './screens/archive.js';
import { DayScreen, News } from './screens/registrar.js';
import { ReportScreen, Weeks } from './screens/reports.js';
import { EntryScreen, Review } from './screens/review.js';

const TABS = {
  day: ['اليوم', 'note-pencil'], news: ['الإشعارات', 'bell'], review: ['الاعتماد', 'stamp'], reports: ['التقارير', 'chart-bar'], weeks: ['الأسابيع', 'calendar-dots'],
  archive: ['الأرشيف', 'archive'], users: ['الحسابات', 'users-three'], teams: ['الفرق', 'tree-structure'], log: ['السجل', 'clock-counter-clockwise'],
  backups: ['النسخ', 'database'], setup: ['الإعدادات', 'gear-six']
};
const NAV = {
  registrar: ['day', 'news'],
  manager: ['review', 'reports', 'weeks', 'archive'],
  archivist: ['weeks', 'reports', 'archive', 'news'],
  founder: ['reports', 'weeks', 'archive'],
  tech: ['users', 'teams', 'log', 'backups', 'setup']
};

// '#weekly-2026-11-21' → the tab it belongs to and what it shows. The server checks the role again on every request.
function screenOf(me, hash) {
  const [, name = '', arg = ''] = /^([a-z]*)-?(.*)$/.exec(hash) ?? [];
  const { role } = me.user;
  const nav = NAV[role];
  if (name === 'account') return { tab: '', view: refresh => html`<${Account} ...${refresh} me=${me} />` };
  if (role === 'registrar') {
    if (name === 'news') return { tab: 'news', view: ({ reload }) => html`<${News} me=${me} seen=${reload} />` };
    return { tab: 'day', same: 'day', view: () => html`<${DayScreen} me=${me} day=${name === 'day' && isDay(arg) ? arg : null} week=${name === 'week' && isDay(arg) ? arg : null} />` };
  }
  if (nav.includes('reports')) {
    const kind = { daily: 'daily', day: 'daily', weekly: 'weekly', week: 'weekly', monthly: 'monthly' }[name];
    const valid = kind === 'monthly' ? isMonth(arg) && role !== 'archivist' : kind === 'weekly' ? isDay(arg) && weekStart(arg) === arg : isDay(arg) && !isFriday(arg);
    if (kind && valid) return { tab: 'reports', same: 'reports', view: () => html`<${ReportScreen} me=${me} kind=${kind} period=${arg} />` };
    if (name === 'reports') return { tab: 'reports', same: 'reports', view: () => html`<${ReportScreen} me=${me} />` };
    if (name === 'entry' && /^\d+$/.test(arg)) return { tab: '', view: () => html`<${EntryScreen} me=${me} id=${arg} />` };
  }
  const views = {
    review: () => html`<${Review} />`, weeks: () => html`<${Weeks} me=${me} />`, archive: () => html`<${Archive} />`, news: ({ reload }) => html`<${News} me=${me} seen=${reload} />`,
    users: () => html`<${Users} me=${me} />`, teams: () => html`<${Teams} />`, log: () => html`<${Log} me=${me} />`, backups: ({ signOut }) => html`<${Backups} me=${me} signOut=${signOut} />`,
    setup: ({ reload }) => html`<${Settings} changed=${reload} />`
  };
  const tab = nav.includes(name) ? name : name ? null : nav[0];
  if (!tab) return { tab: '', view: () => html`<${Title}>الصفحة غير موجودة<//><${Empty} title="هذا الرابط لا يفتح شيئاً في حسابك"><a href=${`#${nav[0]}`}>اذهب إلى ${TABS[nav[0]][0]}</a><//>` };
  return { tab, view: tab === 'reports' ? () => html`<${ReportScreen} me=${me} />` : views[tab] };
}

function Shell({ me, reload, signOut }) {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const changed = () => setHash(location.hash.slice(1));
    addEventListener('hashchange', changed);
    changed(); // the address may have moved before this listener was there
    return () => removeEventListener('hashchange', changed);
  }, []);
  const { tab, view, same } = screenOf(me, hash);
  useEffect(() => { scrollTo(0, 0); }, [hash]);
  return html`<div class="shell">
    <header class="top"><a class="org" href=${`#${NAV[me.user.role][0]}`}>${me.org}</a>
      <a class="who" href="#account"><div><span>${me.user.name}</span><small>${ROLES[me.user.role]}</small></div><b class="avatar" aria-hidden="true">${[...me.user.name.trim()][0] ?? ''}</b></a></header>
    <nav class="tabs" aria-label="أقسام النظام">${NAV[me.user.role].map(name => html`<a key=${name} href=${`#${name}`} class=${name === tab ? 'on' : ''} aria-current=${name === tab ? 'page' : undefined}>
      <${Icon} name=${`${TABS[name][1]}${name === tab ? '/fill' : ''}`} size=${24} /><span>${TABS[name][0]}</span>
      ${name === 'news' && me.unread > 0 && html`<b class="count" aria-label=${`${me.unread} غير مقروء`}>${me.unread}</b>`}</a>`)}</nav>
    <main key=${same ?? hash}>${view({ reload, done: reload, signOut })}</main></div>`;
}

function App() {
  const [me, setMe] = useState(undefined); // undefined while loading, null when signed out
  const [error, setError] = useState(null);
  const load = async () => {
    setError(null);
    try {
      setMe(await get('/api/me'));
    } catch (failure) {
      if (failure.status !== 401) setError(failure);
    }
  };
  useEffect(() => {
    onSignedOut(() => setMe(null));
    load();
    // The day changes while a page stays open.
    const back = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  const signOut = async () => {
    try { await post('/api/logout'); } catch (failure) { if (failure.status !== 401) { setError(failure); return; } }
    location.hash = '';
    setMe(null);
  };
  return html`
    ${error && html`<div class="shell"><${Problem} error=${error} retry=${load} /></div>`}
    ${me === undefined && !error && html`<p class="loading" role="status">جارٍ التحميل…</p>`}
    ${me === null && html`<${Login} done=${load} />`}
    ${me?.user.mustChange && html`<${FirstPassword} me=${me} done=${load} signOut=${signOut} />`}
    ${me && !me.user.mustChange && html`<${Shell} key=${me.user.id} me=${me} reload=${load} signOut=${signOut} />`}
    <${Toast} />`;
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
