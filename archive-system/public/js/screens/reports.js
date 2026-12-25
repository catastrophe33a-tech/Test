import { html, useState } from '../../vendor/preact-htm.js';
import { post, put } from '../api.js';
import { addDays, addMonths, dayName, isFriday, monthOf, showDay, showMonth, showTime, showWeek, weekStart } from '../dates.js';
import { REPORTS, STATES, counted } from '../labels.js';
import { platform } from '../platform.js';
import { Button, Confirm, Empty, EntryContent, EntryHead, Field, FileLink, Icon, Loading, Meter, Note, Pill, Problem, StateMark, Stepper, Title, say, useAction, useLoad } from '../ui.js';
import { lastWorkday } from './registrar.js';

const FIRST = { manager: 'daily', archivist: 'weekly', founder: 'monthly' };
const nowOf = { daily: lastWorkday, weekly: weekStart, monthly: today => monthOf(weekStart(today)) };

function neighbours(kind, period, today) {
  if (kind === 'monthly') return [addMonths(period, -1), addMonths(period, 1)];
  if (kind === 'weekly') return [addDays(period, -7), addDays(period, 7)];
  const skip = (day, n) => isFriday(addDays(day, n)) ? addDays(day, 2 * n) : addDays(day, n);
  return [skip(period, -1), skip(period, 1)];
}
const labelOf = { daily: day => `${dayName(day)} ${showDay(day)}`, weekly: showWeek, monthly: showMonth };

export function ReportScreen({ me, kind: asked, period: given }) {
  const { role } = me.user;
  const kind = asked ?? FIRST[role];
  const period = given ?? nowOf[kind](me.today);
  const [older, newer] = neighbours(kind, period, me.today);
  const kinds = Object.keys(REPORTS).filter(name => name !== 'monthly' || role !== 'archivist');
  return html`<${Title}>${REPORTS[kind]}<//>
    <nav class="segments" aria-label="نوع التقرير">${kinds.map(name => html`<a key=${name} href=${`#${name}-${name === kind ? period : nowOf[name](me.today)}`}
      class=${name === kind ? 'on' : ''} aria-current=${name === kind ? 'page' : undefined}>${REPORTS[name].replace('التقرير ', '')}</a>`)}</nav>
    <${Stepper} label=${labelOf[kind](period)} what="الفترات" older=${`${kind}-${older}`} newer=${newer <= nowOf[kind](me.today) && `${kind}-${newer}`} />
    <${Report} key=${`${kind}/${period}`} me=${me} kind=${kind} period=${period} />`;
}

function Report({ me, kind, period }) {
  const path = `/api/reports/${kind}/${period}`;
  const { data, error, reload } = useLoad(path);
  if (!data) return error ? html`<${Problem} error=${error} retry=${reload} />` : html`<${Loading} />`;
  const { report, files, comments } = data;
  const Body = { daily: Daily, weekly: Weekly, monthly: Monthly }[kind];
  return html`
    <${Problem} error=${error} retry=${reload} />
    <${Body} me=${me} report=${report} reload=${reload} />
    <section class="panel"><h2>الملفات</h2>
      <div class="actions">
        <${FileLink} class="button quiet" url=${`${path}/xlsx`} name=${`${REPORTS[kind]} ${period}.xlsx`} type="file"><${Icon} name="download-simple" />Excel<//>
        <${FileLink} class="button quiet" url=${`${path}/print`} name=${`${REPORTS[kind]} ${period}.html`} type="page"><${Icon} name="printer" />${platform.canPrint ? 'طباعة أو PDF' : 'صفحة الطباعة'}<//>
      </div>
      ${files.length > 0 && html`<h3>النسخ المحفوظة</h3><ul class="versions">${[...Map.groupBy(files, file => file.revision)].map(([revision, both]) => html`<li key=${revision}>
        <div><strong>النسخة ${revision}</strong><small>${showTime(both[0].at, me.zone)} | ${both[0].by}</small><p>${both[0].reason}</p></div>
        <div class="files">${both.map(file => html`<${FileLink} key=${file.id} url=${`/api/report-files/${file.id}`} name=${`${REPORTS[kind]} ${period} نسخة ${revision}.${file.format}`} type=${file.format === 'xlsx' ? 'file' : 'page'}>
          ${file.format === 'xlsx' ? 'Excel' : 'للطباعة'}<//>`)}</div></li>`)}</ul>`}
    </section>
    <${Comments} me=${me} path=${path} comments=${comments} reload=${reload} />`;
}

function Comments({ me, path, comments, reload }) {
  const [body, setBody] = useState('');
  const add = useAction(async () => {
    await post(`${path}/comments`, { body });
    setBody('');
    await reload();
  });
  const isManager = me.user.role === 'manager';
  if (!isManager && !comments.length) return null;
  return html`<section class="panel"><h2>ملاحظات المدير</h2>
    ${comments.map(comment => html`<div class="comment" key=${comment.id}><p>${comment.body}</p><small>${comment.by} | ${showTime(comment.at, me.zone)}</small></div>`)}
    ${isManager && html`<form class="stack" onSubmit=${event => { event.preventDefault(); add.run(); }}>
      <${Field} label="ملاحظة على هذا التقرير" hint="يراها المؤرشف والمؤسس، ولا يراها أصحاب التسجيل."><textarea rows="2" required maxlength="2000" value=${body} onInput=${event => setBody(event.target.value)}></textarea><//>
      <${Problem} error=${add.error} /><${Button} type="submit" kind="quiet" busy=${add.busy}>إضافة الملاحظة<//></form>`}
  </section>`;
}

/** The one large figure of a report, with what stands behind it. */
const Headline = ({ totals, children }) => html`<section class="headline">
  <p><strong>${totals.received}</strong> من ${totals.expected} وصلت</p>
  <div class="track" aria-hidden="true"><i ref=${bar => bar?.style.setProperty('--part', totals.expected ? totals.received / totals.expected : 0)}></i></div>
  <p class="muted">${children}</p></section>`;

const facts = totals => [
  totals.missing ? `الناقص ${totals.missing}` : 'لا نقص',
  totals.pending > 0 && `${totals.pending} بانتظار الاعتماد`
].filter(Boolean).join(' | ');

const Teams = ({ teams }) => teams.length > 0 && html`<section class="panel"><h2>التزام الفرق</h2>
  <div class="meters">${teams.map(team => html`<${Meter} key=${team.id} name=${team.name} part=${team.received} whole=${team.expected} />`)}</div></section>`;

function Daily({ report }) {
  if (!report.people.length) return html`<${Empty} title="لا أحد مطلوب منه التسجيل في هذا اليوم" />`;
  return html`<${Headline} totals=${report.totals}>${facts(report.totals)}<//>
    ${report.missing.length > 0 && html`<section class="panel"><h2>لم يصل منهم</h2><ul class="rows">${report.missing.map(row => html`<li key=${row.userId}>
      <div><strong>${row.name}</strong><small>${row.team}</small>${row.reason && html`<p>${row.reason}</p>`}</div><${Pill} state=${row.state} /></li>`)}</ul></section>`}
    <${Teams} teams=${report.teams} />
    <${Entries} entries=${report.entries} />`;
}

const Entries = ({ entries }) => entries.length > 0 && html`<section class="stack"><h2>ما سُجّل</h2>
  ${entries.map(entry => html`<article class="panel" key=${entry.id}><${EntryHead} entry=${entry} link /><${EntryContent} entry=${entry} /></article>`)}</section>`;

/** People down the side, days across. The main picture of a week. */
function WeekGrid({ people }) {
  const [picked, setPicked] = useState(null);
  const days = people[0].cells.map(cell => cell.day);
  const teams = [...Map.groupBy(people, person => person.teamId).values()];
  const pick = (person, cell) => setPicked({ key: `${person.userId}/${cell.day}`, person, cell });
  return html`<section class="panel grid-panel"><h2>كشف الأسبوع</h2>
    <table class="grid"><thead><tr><th scope="col">الاسم</th>${days.map(day => html`<th key=${day} scope="col"><a href=${`#daily-${day}`} aria-label=${`تقرير ${dayName(day)} ${showDay(day)}`}>
      <span class="long">${dayName(day)}</span><span class="short" aria-hidden="true">${dayName(day).replace(/^ال/, '')}</span><small>${Number(day.slice(8))}</small></a></th>`)}</tr></thead>
    ${teams.map(members => html`<tbody key=${members[0].teamId}><tr class="team"><th scope="rowgroup" colspan="7">${members[0].team}</th></tr>
      ${members.map(person => html`<tr key=${person.userId}><th scope="row">${person.name}</th>${person.cells.map(cell => {
        const label = `${person.name}، ${dayName(cell.day)}: ${STATES[cell.state]}${cell.reason ? `، ${cell.reason}` : ''}`;
        return html`<td key=${cell.day}>${cell.entryId
          ? html`<a href=${`#entry-${cell.entryId}`} aria-label=${label} title=${label}><${StateMark} state=${cell.state} /></a>`
          : html`<button type="button" aria-label=${label} title=${label} aria-pressed=${picked?.key === `${person.userId}/${cell.day}`} onClick=${() => pick(person, cell)}><${StateMark} state=${cell.state} /></button>`}</td>`;
      })}</tr>`)}</tbody>`)}</table>
    <p class="picked" role="status">${picked ? html`<strong>${picked.person.name}</strong> | ${dayName(picked.cell.day)}: ${STATES[picked.cell.state]}${picked.cell.reason && ` | ${picked.cell.reason}`}` : 'اضغط أي خانة لترى تفاصيلها.'}</p>
    <ul class="key" aria-label="معنى العلامات"><li><${StateMark} state="approved" />معتمد</li><li><${StateMark} state="pending" />بانتظار الاعتماد</li><li><${StateMark} state="none" />ناقص</li><li><${StateMark} state="off" />غير مطلوب</li></ul>
  </section>`;
}

function Weekly({ me, report, reload }) {
  if (!report.people.length) return html`<${Empty} title="لا أحد مطلوب منه التسجيل في هذا الأسبوع" />`;
  const canArchive = me.user.role === 'archivist' && !report.archive;
  const byPerson = [...Map.groupBy(report.entries, entry => entry.userId).values()];
  return html`
    ${report.archive ? html`<${Note} icon="lock-simple"><strong>مؤرشف ومقفل</strong><p>أرشفه ${report.archive.archivist} ${showTime(report.archive.at, me.zone)}.${report.archive.note && ` ${report.archive.note}`}</p><//>` : null}
    <${Headline} totals=${report.totals}>${facts(report.totals)}<//>
    <${WeekGrid} people=${report.people} />
    ${canArchive ? html`<${Closing} me=${me} report=${report} reload=${reload} />` : report.missing.length > 0 && html`<section class="panel"><h2>النواقص</h2><ul class="rows">${report.missing.map(row => html`
      <li key=${`${row.userId}/${row.day}`}><div><strong>${row.name}</strong><small>${dayName(row.day)} ${showDay(row.day)}</small><p>${row.reason || 'لم يُكتب السبب بعد.'}</p></div><${Pill} state=${row.state} /></li>`)}</ul></section>`}
    <${Teams} teams=${report.teams} />
    ${byPerson.length > 0 && html`<section class="stack"><h2>ما سُجّل</h2>${byPerson.map(entries => html`<details class="panel" key=${entries[0].userId}>
      <summary>${entries[0].user}<small>${entries[0].team} | ${counted(entries.length, 'entry')}</small></summary>
      ${entries.map(entry => html`<article key=${entry.id}><h3><a href=${`#entry-${entry.id}`}>${dayName(entry.day)} ${showDay(entry.day)}</a> <${Pill} state=${entry.status} /></h3><${EntryContent} entry=${entry} /></article>`)}</details>`)}</section>`}`;
}

function Reason({ week, row, saved }) {
  const [reason, setReason] = useState(row.reason);
  const save = useAction(async () => {
    await put(`/api/weeks/${week}/missing`, { userId: row.userId, day: row.day, reason });
    saved();
  });
  const changed = reason.trim() !== row.reason;
  return html`<li class="reason"><div><strong>${row.name}</strong><small>${dayName(row.day)} ${showDay(row.day)} | ${STATES[row.state]}</small></div>
    <form class="inline" onSubmit=${event => { event.preventDefault(); save.run(); }}>
      <${Field} label="السبب أو الإجراء"><input maxlength="300" value=${reason} onInput=${event => setReason(event.target.value)} /><//>
      <${Button} type="submit" kind="quiet" busy=${save.busy} disabled=${!changed}>${changed || !row.reason ? 'حفظ' : 'محفوظ'}<//></form>
    <${Problem} error=${save.error} /></li>`;
}

/** The archivist's work on an open week: reasons, a reminder, then the lock. */
function Closing({ me, report, reload }) {
  const { week, totals, missing } = report;
  const [name, setName] = useState(me.user.name);
  const [note, setNote] = useState('');
  const remind = useAction(async () => {
    const { sent } = await post(`/api/weeks/${week}/remind`);
    say(sent ? `وصل التذكير إلى ${counted(sent, 'person')}.` : 'وصلهم التذكير من قبل ولم يفتحوه بعد.');
  });
  const lock = useAction(async () => {
    await post(`/api/weeks/${week}/archive`, { name, note });
    say('أُرشف الأسبوع وحُفظت نسختاه.');
    await reload();
  });
  const waiting = report.entries.filter(entry => entry.status === 'pending').length;
  const early = me.today < addDays(week, 5);
  const noReason = missing.filter(row => !row.reason).length;
  return html`
    ${missing.length > 0 && html`<section class="panel"><h2>النواقص</h2>
      <ul class="reasons">${missing.map(row => html`<${Reason} key=${`${row.userId}/${row.day}/${row.reason}`} week=${week} row=${row} saved=${reload} />`)}</ul>
      <${Problem} error=${remind.error} />
      <${Button} kind="quiet" icon="bell" busy=${remind.busy} onClick=${remind.run}>ذكّر من عليهم نقص<//></section>`}
    <section class="panel"><h2>أرشفة الأسبوع</h2>
      ${early ? html`<p>تبدأ الأرشفة يوم الخميس ${showDay(addDays(week, 5))}، آخر أيام الأسبوع.</p>`
        : waiting ? html`<p>بقي ${counted(waiting, 'entry')} بانتظار اعتماد المدير. تُفتح الأرشفة بعد مراجعتها.</p>`
        : html`<div class="stack">
          <${Field} label="اسم الأرشيفي"><input required maxlength="80" value=${name} onInput=${event => setName(event.target.value)} /><//>
          <${Field} label="ملاحظات الأرشفة (اختياري)"><textarea rows="2" maxlength="1000" value=${note} onInput=${event => setNote(event.target.value)}></textarea><//>
          <${Problem} error=${lock.error} />
          <${Confirm} label="أرشفة الأسبوع وقفله" icon="lock-simple" yes="نعم، أرشفه" busy=${lock.busy} disabled=${name.trim().length < 2} run=${lock.run}
            question=${`بعد القفل لا يستطيع أحد التسجيل في هذا الأسبوع. ${totals.missing ? `سيُحفظ ومعه ${counted(totals.missing, 'day')} ناقص${noReason ? `، منها ${noReason} بلا سبب مكتوب` : ''}.` : 'لا نقص فيه.'}`} /></div>`}
    </section>`;
}

function Monthly({ report }) {
  const archived = report.weeks.filter(week => week.state === 'archived').length;
  return html`
    ${report.openWeeks > 0 && html`<${Note} tone="warn" icon="warning-circle"><p>أسبوع أو أكثر من هذا الشهر غير مؤرشف، فأرقامه ليست هنا بعد.</p><//>`}
    ${archived > 0 ? html`<${Headline} totals=${report.totals}>من الأسابيع المؤرشفة فقط | ${counted(report.totals.tasks, 'task')} | ${counted(report.totals.documents, 'document')}<//>`
      : html`<${Empty} title="لا أسبوع مؤرشف في هذا الشهر بعد">تظهر الأرقام بعد أن يؤرشف المؤرشف أول أسبوع.<//>`}
    <section class="panel"><h2>الأسابيع</h2><ul class="rows">${report.weeks.map(week => html`<li key=${week.start}>
      ${week.state === 'later' ? html`<span class="muted">${showWeek(week.start)}</span>` : html`<a href=${`#weekly-${week.start}`}>${showWeek(week.start)}</a>`}
      <small>${week.state === 'archived' ? `${week.received} من ${week.expected}` : week.state === 'open' ? 'غير مؤرشف' : STATES.later}</small></li>`)}</ul></section>
    <${Teams} teams=${report.teams} />
    ${report.people.length > 0 && html`<section class="panel"><h2>الأشخاص</h2><div class="scroll"><table class="numbers"><thead><tr><th scope="col">الاسم</th><th scope="col">وصل</th><th scope="col">ناقص</th><th scope="col">مهام</th><th scope="col">وثائق</th></tr></thead>
      <tbody>${report.people.map(person => html`<tr key=${person.userId}><th scope="row">${person.name}<small>${person.team}</small></th><td>${person.received}/${person.expected}</td><td>${person.missing}</td><td>${person.tasks}</td><td>${person.documents}</td></tr>`)}</tbody></table></div></section>`}
    ${report.categories.length > 0 && html`<section class="panel"><h2>الوثائق حسب التصنيف</h2><ul class="rows">${report.categories.map(row => html`<li key=${row.name}><span>${row.name}</span><strong>${row.count}</strong></li>`)}</ul></section>`}`;
}

export function Weeks({ me }) {
  const [pages, setPages] = useState([]);
  const last = pages.at(-1);
  const { data, error, reload } = useLoad(`/api/weeks${last ? `?before=${last}` : ''}`);
  const thisWeek = weekStart(me.today);
  return html`<${Title}>الأسابيع<//>
    ${last && html`<${Button} kind="quiet" onClick=${() => setPages(pages.slice(0, -1))}>الأحدث<//>`}
    <${Problem} error=${error} retry=${reload} />${!data && !error && html`<${Loading} />`}
    ${data?.weeks.length === 0 && html`<${Empty} title="لا أسابيع بعد">تبدأ القائمة عندما يُنشأ أول حساب تسجيل.<//>`}
    <ul class="records">${data?.weeks.map(week => {
      const ready = !week.archived && me.today >= addDays(week.start, 5);
      const { totals } = week;
      return html`<li key=${week.start}><a class="record ${ready ? 'new' : ''}" href=${`#weekly-${week.start}`}>
        <div><strong>${showWeek(week.start)}</strong><small>${totals.received} من ${totals.expected} وصلت | ${facts(totals)}</small></div>
        <span class="pill ${week.archived ? 'approved' : ready ? 'pending' : ''}">${week.archived ? 'مؤرشف' : ready ? 'ينتظر الأرشفة' : week.start === thisWeek ? 'الأسبوع الجاري' : 'مفتوح'}</span></a></li>`;
    })}</ul>
    ${data?.more && html`<${Button} kind="quiet" onClick=${() => setPages([...pages, data.weeks.at(-1).start])}>أسابيع أقدم<//>`}`;
}
