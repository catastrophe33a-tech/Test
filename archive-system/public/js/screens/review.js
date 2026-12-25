import { html, useState } from '../../vendor/preact-htm.js';
import { post } from '../api.js';
import { dayName, showDay, showTime } from '../dates.js';
import { counted } from '../labels.js';
import { Button, Empty, EntryContent, EntryHead, Field, Loading, Note, Problem, Title, say, useAction, useLoad } from '../ui.js';
import { ItemsEditor, toSend } from './items.js';

// How long a report has waited, said the way people say it after «قبل».
const hours = h => h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${h} ساعات` : `${h} ساعة`;
const days = d => d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? `${d} أيام` : `${d} يوماً`;
export function waited(since, now = Date.now()) {
  const h = Math.floor((now - since) / 3600e3);
  if (h < 1) return 'وصل قبل أقل من ساعة';
  return h < 24 ? `وصل قبل ${hours(h)}` : `وصل قبل ${days(Math.floor(h / 24))}`;
}

function Pending({ entry, done }) {
  const late = entry.submittedAt && Date.now() - entry.submittedAt > 24 * 3600e3;
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  const approve = useAction(async () => {
    await post(`/api/entries/${entry.id}/approve`, { rev: entry.rev });
    say(`اعتُمد تسجيل ${entry.user}.`);
    done();
  });
  const sendBack = useAction(async () => {
    await post(`/api/entries/${entry.id}/return`, { rev: entry.rev, note });
    say(`أُعيد التسجيل إلى ${entry.user}.`);
    done();
  });
  return html`<li class="panel">
    <${EntryHead} entry=${entry} />
    ${entry.submittedAt && html`<p class="waited ${late ? 'late' : ''}">${waited(entry.submittedAt)}</p>`}
    <${EntryContent} entry=${entry} />
    <${Problem} error=${approve.error ?? sendBack.error} />
    ${returning ? html`<form class="stack" onSubmit=${event => { event.preventDefault(); sendBack.run(); }}>
        <${Field} label="ماذا يعدّل؟"><textarea rows="3" required minlength="3" maxlength="1000" value=${note} onInput=${event => setNote(event.target.value)}></textarea><//>
        <div class="actions"><${Button} type="submit" busy=${sendBack.busy}>إعادة مع الملاحظة<//><${Button} kind="quiet" onClick=${() => setReturning(false)}>رجوع<//></div></form>`
      : html`<div class="actions"><${Button} icon="check" busy=${approve.busy} onClick=${approve.run}>اعتماد<//>
        <${Button} kind="quiet" disabled=${approve.busy} onClick=${() => setReturning(true)}>إعادة للتعديل<//></div>`}
  </li>`;
}

export function Review() {
  const { data, error, reload } = useLoad('/api/review');
  const count = data?.entries.length;
  return html`<${Title} sub=${count ? `${counted(count, 'entry')} بانتظارك، الأقدم أولاً` : undefined}>الاعتماد<//>
    <${Problem} error=${error} retry=${reload} />
    ${!data && !error && html`<${Loading} />`}
    ${count === 0 && html`<${Empty} title="لا شيء بانتظارك">كل ما وصل اعتُمد أو أُعيد. تجد النواقص في <a href="#reports">التقارير</a>.<//>`}
    <ul class="stack">${data?.entries.map(entry => html`<${Pending} key=${`${entry.id}/${entry.rev}`} entry=${entry} done=${reload} />`)}</ul>`;
}

function Correct({ entry, done }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ items: entry.items, notes: entry.notes, reason: '' });
  const save = useAction(async () => {
    await post(`/api/entries/${entry.id}/correct`, { rev: entry.rev, notes: form.notes, reason: form.reason, items: toSend(form.items) });
    say('حُفظ التصحيح، والنسخة السابقة باقية.');
    setOpen(false);
    done();
  });
  if (!open) return html`<${Button} kind="quiet" icon="note-pencil" onClick=${() => setOpen(true)}>تصحيح هذا التسجيل<//>`;
  return html`<form class="panel" onSubmit=${event => { event.preventDefault(); save.run(); }}>
    <h2>التصحيح</h2>
    <fieldset disabled=${save.busy}>
      <${ItemsEditor} items=${form.items} change=${items => setForm({ ...form, items })} />
      <${Field} label="ملاحظات اليوم"><textarea rows="3" maxlength="4000" value=${form.notes} onInput=${event => setForm({ ...form, notes: event.target.value })}></textarea><//>
      <${Field} label="سبب التصحيح" hint="يظهر لصاحب التسجيل ويُحفظ مع النسخة الجديدة."><textarea rows="2" required minlength="3" maxlength="500" value=${form.reason} onInput=${event => setForm({ ...form, reason: event.target.value })}></textarea><//>
    </fieldset>
    <${Problem} error=${save.error} />
    <div class="actions"><${Button} type="submit" busy=${save.busy}>حفظ التصحيح<//><${Button} kind="quiet" onClick=${() => setOpen(false)}>رجوع<//></div>
  </form>`;
}

export function EntryScreen({ me, id }) {
  const { data, error, reload } = useLoad(`/api/entries/${id}`);
  const entry = data?.entry;
  if (!entry) return html`<${Title}>تسجيل<//>${error ? html`<${Problem} error=${error} retry=${reload} />` : html`<${Loading} />`}`;
  const older = entry.versions.filter(version => version.version < entry.version);
  const latest = entry.versions[0];
  return html`<${Title} sub=${html`<a href=${`#daily-${entry.day}`}>${dayName(entry.day)} ${showDay(entry.day)}</a> | ${entry.team}`}>${entry.user}<//>
    <section class="panel"><${EntryHead} entry=${entry} /><${EntryContent} entry=${entry} /></section>
    ${entry.status === 'approved' && html`<p class="muted">اعتمده ${entry.reviewer} ${showTime(entry.reviewedAt, me.zone)}.
      ${entry.version > 1 && html` آخر تصحيح: ${latest.by} ${showTime(latest.at, me.zone)}، والسبب: ${latest.reason}`}</p>`}
    ${me.user.role === 'manager' && entry.status === 'pending' && html`<${Note}><p>ينتظر اعتمادك في <a href="#review">صفحة الاعتماد</a>.</p><//>`}
    ${me.user.role === 'manager' && entry.status === 'approved' && html`<${Correct} key=${entry.rev} entry=${entry} done=${reload} />`}
    ${older.length > 0 && html`<section class="stack"><h2>النسخ السابقة</h2>${older.map(version => html`<details class="panel" key=${version.version}>
      <summary>النسخة ${version.version}<small>${version.by} | ${showTime(version.at, me.zone)}</small></summary><${EntryContent} entry=${version.content} /></details>`)}</section>`}`;
}
