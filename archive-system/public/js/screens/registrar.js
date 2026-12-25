import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { del, post, put, upload } from '../api.js';
import { addDays, dayName, isFriday, showDay, showTime, weekStart } from '../dates.js';
import { STATES } from '../labels.js';
import { sha256Hex } from '../password.js';
import { Button, Confirm, Empty, EntryContent, Field, Loading, Note, Pill, Problem, StateMark, Stepper, Title, say, useAction, useLoad } from '../ui.js';
import { ItemsEditor, newItem, toSend } from './items.js';

export const lastWorkday = today => isFriday(today) ? addDays(today, -1) : today;

// What was typed and has not reached the server. It outlives a failed save, a move to another screen and a new sign-in.
export const unsent = new Map();
addEventListener('beforeunload', event => { if (unsent.size) event.preventDefault(); });

const toForm = entry => ({
  rev: entry?.rev ?? 0, notes: entry?.notes ?? '', reply: entry?.reply ?? '',
  items: entry?.items.length ? entry.items : [newItem('report')]
});

const MAX_FILE = 10 * 1024 * 1024;

function DayEditor({ me, day, entry, saved, reload }) {
  const key = `${me.user.id}/${day}`;
  const [form, setForm] = useState(() => unsent.get(key) ?? toForm(entry));
  const keep = next => { unsent.set(key, next); setForm(next); };
  const accept = next => { unsent.delete(key); setForm(toForm(next)); saved(next); };

  const send = async submit => {
    const { entry: next } = await put(`/api/my/entries/${day}`, { rev: form.rev, notes: form.notes, reply: form.reply, items: toSend(form.items), submit });
    return next;
  };
  const save = useAction(async submit => {
    const next = await send(submit);
    accept(next);
    say(submit ? 'وصل التقرير إلى المدير.' : 'حُفظت المسودة.');
  });
  const attach = useAction(async (item, file) => {
    if (item.kind === 'report' ? !item.detail.trim() : !item.title.trim()) throw new Error(item.kind === 'report' ? 'اكتب التقرير أولاً ثم أرفق الملف.' : 'اكتب عنوان الوثيقة أولاً ثم أرفق الملف.');
    if (file.size > MAX_FILE) throw new Error('حجم الملف أكبر من 10 MB.');
    // A file hangs on a saved document, so what is typed is saved first.
    if (unsent.has(key) || !entry) accept(await send(false));
    const bytes = await file.arrayBuffer();
    const { entry: next } = await upload(`/api/my/entries/${day}/files?item=${item.id}`, bytes, {
      'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name), 'x-file-sha256': await sha256Hex(bytes)
    });
    accept(next);
    say('أُرفق الملف.');
  });
  const removeFile = useAction(async file => {
    if (unsent.has(key)) accept(await send(false));
    accept((await del(`/api/my/files/${file.id}`)).entry);
    say('حُذف الملف.');
  });

  const busy = save.busy || attach.busy || removeFile.busy;
  const problem = save.error ?? attach.error ?? removeFile.error;
  const clear = () => [save, attach, removeFile].forEach(action => action.clear());
  const act = action => (...args) => { clear(); return action.run(...args); };
  const refresh = () => { unsent.delete(key); reload(); };
  return html`<form onSubmit=${event => event.preventDefault()}>
    <fieldset disabled=${busy}>
      <${ItemsEditor} items=${form.items} change=${items => keep({ ...form, items })} attach=${act(attach)} removeFile=${act(removeFile)} />
      ${!form.items.some(item => item.kind === 'report') && html`<${Field} label="ملاحظات اليوم (اختياري)"><textarea rows="3" maxlength="4000" value=${form.notes} onInput=${event => keep({ ...form, notes: event.target.value })}></textarea><//>`}
      ${entry?.status === 'returned' && html`<${Field} label="ردك على ملاحظة المدير (اختياري)"><textarea rows="2" maxlength="1000" value=${form.reply} onInput=${event => keep({ ...form, reply: event.target.value })}></textarea><//>`}
    </fieldset>
    <div class="bar">
      <${Problem} error=${problem} />
      ${problem?.code === 'changed' && html`<${Button} kind="quiet" onClick=${refresh}>اعرض النسخة المحفوظة بدل ما كتبته<//>`}
      ${attach.busy && html`<p role="status">يُرفع الملف…</p>`}
      <div class="actions"><${Button} busy=${save.busy} disabled=${busy} onClick=${() => act(save)(true)}>إرسال للاعتماد<//>
        <${Button} kind="quiet" disabled=${busy} onClick=${() => act(save)(false)}>حفظ مسودة<//></div>
    </div>
  </form>`;
}

function Waiting({ day, entry, saved }) {
  const open = useAction(async () => {
    const { entry: next } = await put(`/api/my/entries/${day}`, { rev: entry.rev, notes: entry.notes, reply: entry.reply, items: toSend(entry.items), submit: false });
    saved(next);
  });
  return html`<section class="panel"><${EntryContent} entry=${entry} /></section>
    <${Problem} error=${open.error} />
    <${Confirm} label="فتحه للتعديل" question="سيُسحب التسجيل من المدير حتى ترسله من جديد." yes="افتحه" busy=${open.busy} run=${open.run} />`;
}

export function DayScreen({ me, day: asked, week }) {
  const start = weekStart(asked ?? week ?? me.today);
  const { data, error, reload, change } = useLoad(`/api/my/week?week=${start}`);
  const [turn, setTurn] = useState(0);
  if (!data) return html`<${Title}>تقرير اليوم<//>${error ? html`<${Problem} error=${error} retry=${reload} />` : html`<${Loading} />`}`;

  const stateOf = ({ day, expected, entry }) => entry?.status ?? (day > me.today ? 'later' : expected ? 'none' : 'off');
  const firstMissing = data.days.find(cell => cell.open && ['none', 'draft', 'returned'].includes(stateOf(cell)))?.day;
  const day = asked && !isFriday(asked) ? asked : week ? firstMissing ?? start : lastWorkday(asked ?? me.today);
  const cell = data.days.find(candidate => candidate.day === day);
  const { entry } = cell;
  const state = stateOf(cell);
  const saved = next => change(before => ({
    ...before,
    days: before.days.map(other => other.day === day ? { ...other, entry: next } : other),
    returned: before.returned.filter(other => other !== day || next.status === 'returned')
  }));
  const startAgain = async () => { await reload(); setTurn(turn + 1); };
  const elsewhere = data.returned.filter(other => other !== day);

  return html`
    <${Title} sub=${showDay(day)} side=${html`<${Pill} state=${state} />`}>${dayName(day)}<//>
    <${Stepper} label=${`${showDay(start)} – ${showDay(addDays(start, 5))}`} what="الأسابيع"
      older=${start > weekStart(data.startDay) && `day-${addDays(day, -7)}`} newer=${addDays(start, 7) <= me.today && `day-${addDays(day, 7) > me.today ? lastWorkday(me.today) : addDays(day, 7)}`} />
    <nav class="strip" aria-label="أيام الأسبوع">${data.days.map(other => html`
      <a key=${other.day} href=${`#day-${other.day}`} class=${other.day === day ? 'on' : ''} aria-current=${other.day === day ? 'date' : undefined}
        aria-label=${`${dayName(other.day)} ${showDay(other.day)}، ${STATES[stateOf(other)]}`}><span>${dayName(other.day)}</span><${StateMark} state=${stateOf(other)} /></a>`)}</nav>
    ${elsewhere.length > 0 && html`<${Note} tone="warn" icon="warning-circle"><p>أعاد المدير تسجيلاً آخر للتعديل:</p><p class="links">${elsewhere.map(other => html`<a key=${other} href=${`#day-${other}`}>${dayName(other)} ${showDay(other)}</a>`)}</p><//>`}
    ${entry?.status === 'returned' && html`<${Note} tone="warn" icon="warning-circle"><strong>ملاحظة المدير</strong><p>${entry.reviewNote}</p><//>`}
    <${DayBody} key=${`${day}/${entry?.status === 'pending' || entry?.status === 'approved'}/${data.archived}/${turn}`} ...${{ me, day, entry, saved, reload: startAgain, cell, archived: data.archived, startDay: data.startDay }} />`;
}

function DayBody({ me, day, entry, saved, reload, cell, archived, startDay }) {
  if (archived || entry?.status === 'approved') {
    return html`<${Note} icon="lock-simple"><p>${archived ? 'هذا الأسبوع مؤرشف ومقفل.' : `اعتمده ${entry.reviewer} ${showTime(entry.reviewedAt, me.zone)}. إذا كان فيه خطأ فالتصحيح عند المدير.`}</p><//>
      ${entry ? html`<section class="panel"><${EntryContent} entry=${entry} /></section>` : html`<${Empty} title="لم تسجّل هذا اليوم" />`}`;
  }
  if (entry?.status === 'pending') return html`<${Waiting} day=${day} entry=${entry} saved=${saved} />`;
  if (day > me.today) return html`<${Empty} title="هذا اليوم لم يأتِ بعد">يمكنك التسجيل فيه عندما يحين.<//>`;
  if (day < startDay) return html`<${Empty} title="قبل بداية عملك">بدأ حسابك يوم ${showDay(startDay)}.<//>`;
  return html`${!cell.expected && !entry && html`<${Note}><p>هذا اليوم غير مطلوب من فريقك، ويمكنك التسجيل فيه إذا عملت.</p><//>`}
    <${DayEditor} me=${me} day=${day} entry=${entry} saved=${saved} reload=${reload} />`;
}

export function News({ me, seen }) {
  const { data, error, reload } = useLoad('/api/notifications');
  useEffect(() => {
    if (data?.notifications.some(item => !item.read)) post('/api/notifications/read').then(seen, () => {});
  }, [data]);
  return html`<${Title}>الإشعارات<//>
    <${Problem} error=${error} retry=${reload} />
    ${!data && !error && html`<${Loading} />`}
    ${data && !data.notifications.length && html`<${Empty} title="لا توجد إشعارات">يصلك هنا اعتماد تسجيلاتك أو إعادتها، والتذكير بالأيام الناقصة.<//>`}
    <ul class="records">${data?.notifications.map(item => html`<li key=${item.id} class="record ${item.read ? '' : 'new'}">
      <p>${item.link ? html`<a href=${`#${item.link}`}>${item.body}</a>` : item.body}</p><small>${showTime(item.at, me.zone)}</small></li>`)}</ul>`;
}
