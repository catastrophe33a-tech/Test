import { html, useCallback, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { get } from './api.js';
import { dayName, showDay } from './dates.js';
import { ICONS } from './icons.js';
import { STATES, percent } from './labels.js';
import { platform } from './platform.js';

// The shapes are fixed strings from icons.js, never text from the server, so setting them as markup is safe.
export const Icon = ({ name, size = 20, bold }) => html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width=${bold ? 2.4 : 1.9} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] ?? '' }}></svg>`;

/** Reads a path and reads it again when the path changes. An answer to an older path is dropped. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const turn = ++latest.current;
    setState(before => ({ ...before, error: null, loading: true }));
    try {
      const data = await get(path);
      if (turn === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (turn === latest.current) setState(before => ({ ...before, error, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    setState({ data: null, error: null, loading: true });
    reload();
    return () => { latest.current++; };
  }, [reload]);
  const change = update => setState(before => ({ ...before, data: update(before.data) }));
  return { ...state, reload, change };
}

/** Runs one action at a time and keeps its error. `run` resolves to undefined when it failed. */
export function useAction(action) {
  const [state, setState] = useState({ busy: false, error: null });
  const running = useRef(false);
  const run = async (...args) => {
    if (running.current) return undefined;
    running.current = true;
    setState({ busy: true, error: null });
    try {
      const result = await action(...args);
      setState({ busy: false, error: null });
      return result ?? true;
    } catch (error) {
      setState({ busy: false, error });
      return undefined;
    } finally {
      running.current = false;
    }
  };
  return { ...state, run, clear: () => setState({ busy: false, error: null }) };
}

let announce = () => {};
export const say = message => announce(message);
export function Toast() {
  const [message, setMessage] = useState('');
  const timer = useRef();
  announce = text => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), 4500);
  };
  return html`<div class="toast ${message ? 'on' : ''}" role="status">${message}</div>`;
}

export const Button = ({ busy, icon, kind = 'primary', children, disabled, ...rest }) => html`
  <button type="button" class="button ${kind}" disabled=${busy || disabled} aria-busy=${busy ? 'true' : undefined} ...${rest}>
    ${icon && html`<${Icon} name=${icon} />`}${busy ? 'لحظة…' : children}
  </button>`;

export const Field = ({ label, hint, children }) => html`<label class="field"><span>${label}</span>${children}${hint && html`<small>${hint}</small>`}</label>`;

export const Problem = ({ error, retry }) => error && html`
  <div class="notice bad" role="alert"><${Icon} name="warning-circle" /><p>${error.message}</p>
    ${retry && html`<button type="button" class="button quiet" onClick=${retry}>إعادة المحاولة</button>`}</div>`;

export const Note = ({ tone = '', icon, children }) => html`<div class="notice ${tone}">${icon && html`<${Icon} name=${icon} />`}<div>${children}</div></div>`;

export const Empty = ({ title, children }) => html`<div class="empty"><strong>${title}</strong>${children && html`<p>${children}</p>`}</div>`;

export const Loading = () => html`<div class="skeleton" role="status" aria-label="جارٍ التحميل"><i></i><i></i><i></i></div>`;

const STATE_ICONS = { approved: 'check', pending: 'clock', returned: 'x', draft: 'x', none: 'x', off: 'minus' };
export const StateMark = ({ state }) => html`<span class="mark ${state}">${STATE_ICONS[state] && html`<${Icon} name=${STATE_ICONS[state]} size=${15} bold />`}</span>`;
export const Pill = ({ state, children }) => html`<span class="pill ${state}">${STATE_ICONS[state] && html`<${Icon} name=${STATE_ICONS[state]} size=${13} bold />`}${children ?? STATES[state]}</span>`;

export function Title({ children, side, sub }) {
  const heading = useRef();
  const text = [children].flat().join('');
  useEffect(() => {
    document.title = `${text} | نظام الفريق التنظيمي`;
  }, [text]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  return html`<header class="title"><div><h1 tabindex="-1" ref=${heading}>${children}</h1>${sub && html`<p>${sub}</p>`}</div>${side}</header>`;
}

/** Older on the right and newer on the left, the way the days are written. */
export const Stepper = ({ label, older, newer, what }) => html`
  <nav class="stepper" aria-label=${`التنقل بين ${what}`}>
    ${older ? html`<a class="button quiet" href=${`#${older}`} aria-label="السابق"><${Icon} name="caret-right" /></a>` : html`<span class="button quiet" aria-hidden="true"></span>`}
    <strong>${label}</strong>
    ${newer ? html`<a class="button quiet" href=${`#${newer}`} aria-label="التالي"><${Icon} name="caret-left" /></a>` : html`<span class="button quiet" aria-hidden="true"></span>`}
  </nav>`;

export const Meter = ({ name, part, whole }) => html`
  <div class="meter"><span>${name}</span><strong>${percent(part, whole)}</strong><small>${part} من ${whole}</small>
    <div class="track" aria-hidden="true"><i ref=${bar => bar?.style.setProperty('--part', whole ? part / whole : 0)}></i></div></div>`;

const size = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** A link to a file on the server. Where links cannot work, the platform opens it. */
export function FileLink({ url, name, type, class: kind = 'file', children }) {
  const { busy, error, run } = useAction(() => platform.open(url, { name, type }));
  if (!platform.open) return html`<a class=${kind} href=${url} target=${type === 'file' ? undefined : '_blank'} rel="noopener">${children}</a>`;
  return html`<button type="button" class=${kind} disabled=${busy} onClick=${run}>${children}</button>${error && html`<small class="error" role="alert">${error.message}</small>`}`;
}

export const Attachment = ({ file }) => html`
  <${FileLink} url=${`/api/files/${file.id}`} name=${file.name} type=${file.mime === 'application/pdf' ? 'file' : 'image'}>
    <${Icon} name="paperclip" size=${17} /><bdi>${file.name}</bdi><small>${size(file.size)}</small><//>`;

/** What one person registered on one day. */
export const EntryContent = ({ entry }) => {
  const reports = entry.items.filter(item => item.kind === 'report');
  const tasks = entry.items.filter(item => item.kind === 'task');
  const documents = entry.items.filter(item => item.kind === 'document');
  return html`<div class="content">
    ${reports.map(item => html`<h4 key=${`h${item.id}`}>التقرير</h4><p key=${item.id} class="report-text">${item.detail}</p>
      ${item.files.length > 0 && html`<div class="files" key=${`f${item.id}`}>${item.files.map(file => html`<${Attachment} key=${file.id} file=${file} />`)}</div>`}`)}
    ${tasks.length > 0 && html`<h4>المهام المنجزة</h4><ul class="tasks">${tasks.map(item => html`<li key=${item.id}>${item.title}${item.detail && html`<p>${item.detail}</p>`}</li>`)}</ul>`}
    ${documents.length > 0 && html`<h4>الوثائق</h4><ul class="documents">${documents.map(item => html`<li key=${item.id}>
      <strong>${item.title}</strong>
      ${(item.ref || item.category) && html`<small>${[item.ref && `رقم ${item.ref}`, item.category].filter(Boolean).join(' | ')}</small>`}
      ${item.detail && html`<p>${item.detail}</p>`}
      ${item.files.length > 0 && html`<div class="files">${item.files.map(file => html`<${Attachment} key=${file.id} file=${file} />`)}</div>`}
    </li>`)}</ul>`}
    ${entry.notes && html`<h4>الملاحظات</h4><p>${entry.notes}</p>`}
    ${entry.reply && html`<h4>رد صاحب التسجيل</h4><p>${entry.reply}</p>`}
  </div>`;
};

export const EntryHead = ({ entry, link }) => html`
  <div class="entry-head"><div><h3>${link ? html`<a href=${`#entry-${entry.id}`}>${entry.user}</a>` : entry.user}</h3>
    <small>${entry.team} | <span class="together">${dayName(entry.day)} ${showDay(entry.day)}</span></small></div><${Pill} state=${entry.status} /></div>`;

/** Asks once more, in place, before something that cannot be undone. */
export function Confirm({ label, question, yes, icon, busy, disabled, run }) {
  const [asked, setAsked] = useState(false);
  if (!asked) return html`<${Button} icon=${icon} disabled=${disabled} onClick=${() => setAsked(true)}>${label}<//>`;
  return html`<div class="confirm" role="group" aria-label=${label}><p>${question}</p>
    <div class="actions"><${Button} busy=${busy} onClick=${async () => { if (!await run()) setAsked(false); }}>${yes}<//>
    <${Button} kind="quiet" disabled=${busy} onClick=${() => setAsked(false)}>رجوع<//></div></div>`;
}
