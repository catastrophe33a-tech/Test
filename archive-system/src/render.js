import { dayName, showDay, showMonth, showTime, showWeek, weekDays } from '../public/js/dates.js';
import { REPORTS, STATES, percent } from '../public/js/labels.js';

const head = names => names.map(v => ({ v, s: 'head' }));
const rate = row => row.expected ? { v: row.received / row.expected, s: 'percent' } : '–';
const label = v => ({ v, s: 'label' });

const reportOf = entry => entry.items.filter(item => item.kind === 'report');
const reportLine = item => [item.detail, item.files.length && `المرفقات: ${item.files.map(file => file.name).join('، ')}`].filter(Boolean).join('\n');
const tasksOf = entry => entry.items.filter(item => item.kind === 'task');
const documentsOf = entry => entry.items.filter(item => item.kind === 'document');
const taskLine = item => `${item.title}${item.detail ? `: ${item.detail}` : ''}`;
const documentLine = item => [
  item.title, item.ref && `رقم ${item.ref}`, item.category, item.detail, item.files.length && `المرفقات: ${item.files.map(file => file.name).join('، ')}`
].filter(Boolean).join(' | ');

export const periodTitle = (kind, report) => kind === 'daily' ? `${dayName(report.day)} ${showDay(report.day)}` : kind === 'weekly' ? showWeek(report.week) : showMonth(report.month);

const teamRows = report => [
  head(['الفريق', 'المتوقعة', 'المستلمة', 'الناقصة', 'نسبة الالتزام']),
  ...report.teams.map(team => [team.name, team.expected, team.received, team.missing, rate(team)]),
  ['المجموع', report.totals.expected, report.totals.received, report.totals.missing, rate(report.totals)]
];

/** The sheets of a report's Excel file. */
export function reportSheets(kind, report, settings) {
  const top = [[{ v: `${REPORTS[kind]}: ${periodTitle(kind, report)}`, s: 'title' }], [label(settings.org_name)]];
  if (kind === 'monthly') {
    return [
      { name: 'الملخص', widths: [30, 13, 13, 13, 15], rows: [
        ...top,
        [label('الأرقام من الأسابيع المؤرشفة فقط.')],
        [], ...teamRows(report), [],
        head(['الأسبوع', 'المتوقعة', 'المستلمة', 'الناقصة', 'الحالة']),
        ...report.weeks.map(week => week.state === 'archived'
          ? [showWeek(week.start), week.expected, week.received, week.missing, 'مؤرشف']
          : [showWeek(week.start), '–', '–', '–', week.state === 'open' ? 'أسبوع غير مؤرشف' : STATES.later])
      ] },
      { name: 'الأشخاص', widths: [24, 24, 12, 12, 12, 14, 12], freeze: 1, rows: [
        head(['الفريق', 'الاسم', 'المتوقعة', 'المستلمة', 'الناقصة', 'نسبة الالتزام', 'الملفات']),
        ...report.people.map(person => [person.team, person.name, person.expected, person.received, person.missing, rate(person), person.files])
      ] },
      { name: 'الوثائق', widths: [28, 12], freeze: 1, rows: [head(['التصنيف', 'العدد']), ...report.categories.map(row => [row.name, row.count])] }
    ];
  }
  const { archive } = report;
  return [
    { name: 'الملخص', widths: [30, 13, 13, 13, 15], rows: [
      ...top,
      [label(archive ? 'مؤرشف ومقفل' : 'غير مؤرشف')],
      ...(archive ? [[label('اسم الأرشيفي'), archive.archivist], [label('تاريخ الأرشفة'), showTime(archive.at, settings.time_zone)], [label('ملاحظات الأرشفة'), archive.note]] : []),
      [], ...teamRows(report)
    ] },
    { name: 'التقارير', widths: [11, 13, 20, 20, 70, 40, 40, 34, 17], freeze: 1, rows: [
      head(['اليوم', 'التاريخ', 'الفريق', 'اسم العضو', 'التقرير', 'المهام المنجزة', 'الوثائق', 'الملاحظات', 'الحالة']),
      ...report.entries.map(entry => [
        dayName(entry.day), showDay(entry.day), entry.team, entry.user, reportOf(entry).map(reportLine).join('\n'),
        tasksOf(entry).map(taskLine).join('\n'), documentsOf(entry).map(documentLine).join('\n'), entry.notes, STATES[entry.status]
      ])
    ] },
    { name: 'النواقص', widths: [20, 20, 11, 13, 20, 44], freeze: 1, rows: [
      head(['الفريق', 'العضو', 'اليوم الناقص', 'التاريخ', 'الحالة', 'السبب / الإجراء']),
      ...report.missing.map(row => [row.team, row.name, dayName(row.day), showDay(row.day), STATES[row.state], row.reason])
    ] }
  ];
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ENTITIES[char]);

const table = (heads, rows, name = '') => `<table class="${name}"><thead><tr>${heads.map(cell => `<th>${esc(cell)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const row = cells => `<tr>${cells.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`;

const teamTable = report => table(['الفريق', 'المتوقعة', 'المستلمة', 'الناقصة', 'نسبة الالتزام'],
  [...report.teams, { ...report.totals, name: 'المجموع' }].map(team => row([team.name, team.expected, team.received, team.missing, percent(team.received, team.expected)])), 'numbers');

const MARKS = { approved: '✓', pending: '…', returned: '✕', draft: '✕', none: '✕', off: '–', later: '' };

function grid(report) {
  const days = weekDays(report.week);
  return `<section><h2>كشف الأسبوع</h2>${table(['الاسم', ...days.map(dayName)], report.people.map(person =>
    `<tr><td>${esc(person.name)}<small>${esc(person.team)}</small></td>${person.cells.map(cell => `<td class="mark ${cell.state}">${MARKS[cell.state]}</td>`).join('')}</tr>`), 'grid')}
    <p class="key">✓ معتمد &nbsp; … بانتظار الاعتماد &nbsp; ✕ ناقص &nbsp; – غير مطلوب</p></section>`;
}

const entryBlock = entry => {
  const line = (title, lines) => lines.length ? `<h4>${title}</h4><ul>${lines.map(value => `<li>${esc(value)}</li>`).join('')}</ul>` : '';
  return `<article><h3>${esc(entry.user)} <small>${esc(entry.team)} | ${dayName(entry.day)} ${showDay(entry.day)} | ${STATES[entry.status]}</small></h3>
    ${reportOf(entry).map(item => `<h4>التقرير</h4><p>${esc(item.detail)}</p>${item.files.length ? `<p><small>المرفقات: ${esc(item.files.map(file => file.name).join('، '))}</small></p>` : ''}`).join('')}${line('المهام المنجزة', tasksOf(entry).map(taskLine))}${line('الوثائق', documentsOf(entry).map(documentLine))}${entry.notes ? `<h4>الملاحظات</h4><p>${esc(entry.notes)}</p>` : ''}</article>`;
};

const missingTable = report => `<section><h2>النواقص</h2>${report.missing.length
  ? table(['الفريق', 'العضو', 'اليوم الناقص', 'الحالة', 'السبب / الإجراء'], report.missing.map(item => row([item.team, item.name, `${dayName(item.day)} ${showDay(item.day)}`, STATES[item.state], item.reason])))
  : '<p>لا يوجد نقص.</p>'}</section>`;

function body(kind, report, settings) {
  if (kind === 'monthly') {
    return `<section><h2>الفرق</h2>${teamTable(report)}<p class="key">الأرقام من الأسابيع المؤرشفة فقط.</p></section>
      <section><h2>الأسابيع</h2>${table(['الأسبوع', 'المتوقعة', 'المستلمة', 'الناقصة', 'الحالة'], report.weeks.map(week => row(week.state === 'archived'
        ? [showWeek(week.start), week.expected, week.received, week.missing, 'مؤرشف']
        : [showWeek(week.start), '–', '–', '–', week.state === 'open' ? 'أسبوع غير مؤرشف' : STATES.later])), 'numbers')}</section>
      <section><h2>الأشخاص</h2>${table(['الاسم', 'الفريق', 'المتوقعة', 'المستلمة', 'الالتزام', 'الملفات'], report.people.map(person =>
        row([person.name, person.team, person.expected, person.received, percent(person.received, person.expected), person.files])), 'numbers wide')}</section>
      ${report.categories.length ? `<section><h2>حسب التصنيف</h2>${table(['التصنيف', 'العدد'], report.categories.map(item => row([item.name, item.count])), 'numbers')}</section>` : ''}`;
  }
  const { archive } = report;
  return `<section><h2>ملخص الفرق</h2>${teamTable(report)}</section>
    ${kind === 'weekly' ? grid(report) : ''}
    ${missingTable(report)}
    <section><h2>التسجيلات</h2>${report.entries.map(entryBlock).join('') || '<p>لا توجد تسجيلات.</p>'}</section>
    ${kind === 'weekly' ? `<section class="sign"><h2>اعتماد الأرشفة</h2><dl><div><dt>اسم الأرشيفي</dt><dd>${esc(archive?.archivist)}</dd></div><div><dt>التوقيع</dt><dd></dd></div><div><dt>التاريخ</dt><dd>${archive ? showTime(archive.at, settings.time_zone) : ''}</dd></div></dl>${archive?.note ? `<p>${esc(archive.note)}</p>` : ''}</section>` : ''}`;
}

const STYLE = `@font-face{font-family:Cairo;src:url(/fonts/cairo/Cairo-Variable.woff2) format("woff2");font-weight:200 1000}
@font-face{font-family:"Aref Ruqaa";src:url(/fonts/aref-ruqaa/ArefRuqaa-Bold.woff2) format("woff2");font-weight:700}
@page{size:A4;margin:14mm}*{box-sizing:border-box}
body{margin:0 auto;max-width:190mm;padding:20px;color:#16202e;background:#fff;font:13px/1.65 Cairo,Tahoma,sans-serif}
header{border-bottom:2px solid #1f3a68;padding-bottom:10px;margin-bottom:14px}header p{margin:0;color:#4a5a70}
h1{margin:0;font:700 30px/1.35 "Aref Ruqaa",Cairo,serif}h2{font-size:16px;margin:20px 0 8px}h3{font-size:14px;margin:0 0 4px}h4{font-size:12px;margin:6px 0 0;color:#4a5a70}
h3 small,td small{font-weight:400;color:#4a5a70;font-size:11px}td small{display:block}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #c5cedb;padding:5px 7px;text-align:right;vertical-align:top;overflow-wrap:anywhere}th{overflow-wrap:normal}
th{background:#1f3a68;color:#fff;font-weight:600;-webkit-print-color-adjust:exact;print-color-adjust:exact}thead{display:table-header-group}tr{break-inside:avoid}
.numbers td:not(:first-child),.mark{text-align:center;font-variant-numeric:tabular-nums}.numbers.wide td:nth-child(2){text-align:right}
.none,.draft,.returned{color:#a32020;font-weight:700}.approved{color:#176b3a;font-weight:700}.key{color:#4a5a70;font-size:11px;margin:6px 0 0}
article{border:1px solid #c5cedb;border-radius:6px;padding:9px 12px;margin-bottom:8px;break-inside:avoid}article p{margin:0;white-space:pre-line}
ul{margin:0;padding-inline-start:18px}li{white-space:pre-line}
dl{display:flex;gap:14px;margin:0}dl div{flex:1;border:1px solid #c5cedb;border-radius:6px;padding:8px 10px;min-height:64px}dt{color:#4a5a70;font-size:11px}dd{margin:0;font-weight:600}.sign{break-inside:avoid}
button{font:600 15px Cairo,sans-serif;min-height:44px;padding:0 20px;border:0;border-radius:9px;background:#1f3a68;color:#fff;cursor:pointer;margin-bottom:18px}
@media screen and (max-width:600px){table{font-size:11px}th,td{padding:4px 3px}}
@media print{body{padding:0;max-width:none}button{display:none}}`;

/** A page for printing or saving as PDF. Stored with each archived report. */
export function printPage(kind, report, settings, now) {
  const title = `${REPORTS[kind]}: ${periodTitle(kind, report)}`;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head>
<body><button id="print" type="button">طباعة أو حفظ PDF</button>
<header><h1>${REPORTS[kind]}</h1><p>${esc(settings.org_name)} | ${esc(periodTitle(kind, report))}</p><p>أُعدّت هذه النسخة ${showTime(now, settings.time_zone)}</p></header>
<main>${body(kind, report, settings)}</main><script src="/js/print.js"></script></body></html>`;
}
