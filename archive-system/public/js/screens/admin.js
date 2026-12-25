import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { get, patch, post, put } from '../api.js';
import { DAY_NAMES, localNow, showDay, showTime } from '../dates.js';
import { ACTIONS, ROLES, counted } from '../labels.js';
import { cleanUsername, stretch, temporaryPassword } from '../password.js';
import { Button, Confirm, Empty, Field, FileLink, Icon, Loading, Note, Problem, Title, say, useAction, useLoad } from '../ui.js';

/** Shown once. The server never receives the password itself, so it cannot be shown again. */
function Temporary({ given, close }) {
  const [copied, setCopied] = useState(false);
  const text = `اسم المستخدم: ${given.username}\nكلمة المرور المؤقتة: ${given.password}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { say('تعذّر النسخ. اكتبها يدوياً.'); }
  };
  return html`<${Note} tone="warn" icon="warning-circle"><strong>كلمة مرور ${given.name} المؤقتة</strong>
    <p class="secret"><bdi dir="ltr">${given.password}</bdi></p>
    <p>اسم المستخدم: <bdi dir="ltr">${given.username}</bdi>. سلّمها له مباشرة، فلن تظهر هنا مرة ثانية، وسيُطلب منه تغييرها عند الدخول.</p>
    <div class="actions"><${Button} kind="quiet" icon="copy" onClick=${copy}>${copied ? 'نُسخت' : 'نسخ'}<//><${Button} kind="quiet" onClick=${close}>سلّمتها<//></div><//>`;
}

const RoleSelect = ({ value, set }) => html`<select value=${value} onChange=${event => set(event.target.value)}>${Object.entries(ROLES).map(([role, name]) => html`<option key=${role} value=${role}>${name}</option>`)}</select>`;
const TeamSelect = ({ teams, value, set }) => html`<select required value=${String(value ?? '')} onChange=${event => set(Number(event.target.value) || null)}><option value="">اختر الفريق</option>
  ${teams.filter(team => team.active || team.id === value).map(team => html`<option key=${team.id} value=${String(team.id)}>${team.name}</option>`)}</select>`;

function NewUser({ me, teams, done }) {
  const blank = { name: '', username: '', role: 'registrar', teamId: null, startDay: me.today };
  const [form, setForm] = useState(blank);
  const set = field => value => setForm({ ...form, [field]: value });
  const make = useAction(async () => {
    const password = temporaryPassword();
    await post('/api/admin/users', { ...form, secret: await stretch(form.username, password) });
    const given = { name: form.name.trim(), username: cleanUsername(form.username), password };
    setForm(blank);
    done(given);
  });
  return html`<details class="panel"><summary>حساب جديد</summary><form class="stack" onSubmit=${event => { event.preventDefault(); make.run(); }}>
    <${Field} label="الاسم"><input required maxlength="80" value=${form.name} onInput=${event => set('name')(event.target.value)} /><//>
    <${Field} label="اسم المستخدم" hint="أحرف إنجليزية وأرقام بلا مسافات، مثل sara1"><input dir="ltr" required minlength="3" maxlength="32" autocapitalize="none" autocomplete="off" spellcheck="false" value=${form.username} onInput=${event => set('username')(event.target.value)} /><//>
    <div class="pair"><${Field} label="الدور"><${RoleSelect} value=${form.role} set=${set('role')} /><//>
    ${form.role === 'registrar' && html`<${Field} label="الفريق"><${TeamSelect} teams=${teams} value=${form.teamId} set=${set('teamId')} /><//>
      <${Field} label="يبدأ التسجيل من"><input type="date" required value=${form.startDay} onInput=${event => set('startDay')(event.target.value)} /><//>`}</div>
    <${Problem} error=${make.error} /><${Button} type="submit" busy=${make.busy}>إنشاء الحساب<//></form></details>`;
}

function User({ me, user, teams, done, reload }) {
  const [form, setForm] = useState({ name: user.name, role: user.role, teamId: user.teamId });
  const save = useAction(async () => {
    await patch(`/api/admin/users/${user.id}`, form);
    say('حُفظ الحساب.');
    await reload();
  });
  const toggle = useAction(async () => {
    await patch(`/api/admin/users/${user.id}`, { active: !user.active });
    say(user.active ? `عُطّل حساب ${user.name}.` : `فُعّل حساب ${user.name}.`);
    await reload();
  });
  const reset = useAction(async () => {
    const password = temporaryPassword();
    await post(`/api/admin/users/${user.id}/reset`, { secret: await stretch(user.username, password) });
    done({ name: user.name, username: user.username, password });
  });
  const isMe = user.id === me.user.id;
  return html`<li><details class="record-box ${user.active ? '' : 'off'}"><summary><div><strong>${user.name}</strong>
      <small>${[ROLES[user.role], user.team, html`<bdi dir="ltr">${user.username}</bdi>`].filter(Boolean).map((part, i) => html`${i > 0 && ' | '}${part}`)}</small></div>
      ${user.active ? user.mustChange && html`<span class="pill pending">لم يغيّر المؤقتة</span>` : html`<span class="pill">معطّل</span>`}</summary>
    <form class="stack" onSubmit=${event => { event.preventDefault(); save.run(); }}>
      <p class="muted">${user.seenAt ? `آخر نشاط ${showTime(user.seenAt, me.zone)}` : 'غير داخل الآن'}${user.role === 'registrar' ? ` | يسجّل من ${showDay(user.startDay)}` : ''}${user.endDay ? ` إلى ${showDay(user.endDay)}` : ''}</p>
      <${Field} label="الاسم"><input required maxlength="80" value=${form.name} onInput=${event => setForm({ ...form, name: event.target.value })} /><//>
      <div class="pair"><${Field} label="الدور"><${RoleSelect} value=${form.role} set=${role => setForm({ ...form, role })} /><//>
      ${form.role === 'registrar' && html`<${Field} label="الفريق"><${TeamSelect} teams=${teams} value=${form.teamId} set=${teamId => setForm({ ...form, teamId })} /><//>`}</div>
      <${Problem} error=${save.error ?? toggle.error ?? reset.error} />
      <${Button} type="submit" busy=${save.busy}>حفظ التعديل<//>
    </form>
    ${!isMe && html`<div class="actions apart">
      ${user.active && html`<${Confirm} label="كلمة مرور مؤقتة" question=${`ستتوقف كلمة مرور ${user.name} الحالية ويخرج من النظام.`} yes="أعطه واحدة جديدة" busy=${reset.busy} run=${reset.run} />`}
      <${Confirm} label=${user.active ? 'تعطيل الحساب' : 'تفعيل الحساب'} question=${user.active ? `لن يستطيع ${user.name} الدخول. تسجيلاته تبقى كما هي.` : `يعود ${user.name} إلى العمل من اليوم.`} yes=${user.active ? 'نعم، عطّله' : 'نعم، فعّله'} busy=${toggle.busy} run=${toggle.run} /></div>`}
  </details></li>`;
}

export function Users({ me }) {
  const users = useLoad('/api/admin/users');
  const teams = useLoad('/api/admin/teams');
  const [given, setGiven] = useState(null);
  const done = next => { setGiven(next); users.reload(); scrollTo(0, 0); };
  const ready = users.data && teams.data;
  return html`<${Title}>الحسابات<//>
    ${given && html`<${Temporary} given=${given} close=${() => setGiven(null)} />`}
    <${Problem} error=${users.error ?? teams.error} retry=${() => { users.reload(); teams.reload(); }} />
    ${!ready && !users.error && !teams.error && html`<${Loading} />`}
    ${ready && html`${teams.data.teams.length ? html`<${NewUser} me=${me} teams=${teams.data.teams} done=${done} />` : html`<${Empty} title="ابدأ بالفرق">أنشئ <a href="#teams">فريقاً واحداً</a> على الأقل، ثم أضف حسابات أصحاب التسجيل.<//>`}
      <ul class="records">${users.data.users.map(user => html`<${User} key=${`${user.id}/${user.name}/${user.role}/${user.teamId}/${user.active}`} ...${{ me, user, teams: teams.data.teams, done, reload: users.reload }} />`)}</ul>`}`;
}

const Days = ({ days, set }) => html`<fieldset class="days"><legend>الأيام المطلوبة</legend>${DAY_NAMES.map((name, i) => html`<label class="check" key=${name}><input type="checkbox" checked=${days.includes(i)}
  onChange=${event => set(event.target.checked ? [...days, i].sort() : days.filter(day => day !== i))} /><span>${name}</span></label>`)}</fieldset>`;

function Team({ team, reload }) {
  const [form, setForm] = useState({ name: team.name, days: team.days });
  const save = useAction(async change => {
    await (team.id ? patch(`/api/admin/teams/${team.id}`, change ?? form) : post('/api/admin/teams', form));
    say(team.id ? 'حُفظ الفريق.' : 'أُنشئ الفريق.');
    if (!team.id) setForm({ name: team.name, days: team.days });
    await reload();
  });
  return html`<details class=${team.id ? `record-box ${team.active ? '' : 'off'}` : 'panel'}><summary><div><strong>${team.id ? team.name : 'فريق جديد'}</strong>${team.id && html`<small>${counted(team.members, 'person')} | ${team.days.map(day => DAY_NAMES[day]).join('، ')}</small>`}</div>
      ${team.id && !team.active && html`<span class="pill">متوقف</span>`}</summary>
    <form class="stack" onSubmit=${event => { event.preventDefault(); save.run(); }}>
      <${Field} label="اسم الفريق"><input required maxlength="60" value=${form.name} onInput=${event => setForm({ ...form, name: event.target.value })} /><//>
      <${Days} days=${form.days} set=${days => setForm({ ...form, days })} />
      ${team.id && html`<p class="muted">تغيير الأيام يسري على الأسابيع المفتوحة. الأسابيع المؤرشفة لا تتغير.</p>`}
      <${Problem} error=${save.error} />
      <div class="actions"><${Button} type="submit" busy=${save.busy}>${team.id ? 'حفظ التعديل' : 'إنشاء الفريق'}<//>
      ${team.id && html`<${Button} kind="quiet" disabled=${save.busy} onClick=${() => save.run({ active: !team.active })}>${team.active ? 'إيقاف الفريق' : 'إعادة الفريق'}<//>`}</div>
    </form></details>`;
}

export function Teams() {
  const { data, error, reload } = useLoad('/api/admin/teams');
  return html`<${Title}>الفرق<//><${Problem} error=${error} retry=${reload} />${!data && !error && html`<${Loading} />`}
    ${data && html`<${Team} team=${{ name: '', days: [0, 1, 2, 3, 4, 5] }} reload=${reload} />
      <ul class="records">${data.teams.map(team => html`<li key=${`${team.id}/${team.name}/${team.days}/${team.active}`}><${Team} team=${team} reload=${reload} /></li>`)}</ul>`}`;
}

export function Log({ me }) {
  const [rows, setRows] = useState([]);
  const [more, setMore] = useState(false);
  const load = useAction(async before => {
    const page = await get(`/api/admin/audit${before ? `?before=${before}` : ''}`);
    setRows(old => before ? [...old, ...page.rows] : page.rows);
    setMore(page.more);
  });
  useEffect(() => { load.run(); }, []);
  return html`<${Title} sub="لا يُعدَّل ولا يُحذف">سجل العمليات<//><${Problem} error=${load.error} retry=${() => load.run(rows.at(-1)?.id)} />
    ${!rows.length && load.busy && html`<${Loading} />`}
    <ul class="rows panel">${rows.map(row => html`<li key=${row.id}><div><strong>${ACTIONS[row.action] ?? row.action}</strong><small>${row.user}${row.target && ` | ${row.target}`}${row.detail && ` | ${row.detail}`}</small></div><small>${showTime(row.at, me.zone)}</small></li>`)}</ul>
    ${more && html`<${Button} kind="quiet" busy=${load.busy} onClick=${() => load.run(rows.at(-1).id)}>أقدم<//>`}`;
}

function Backup({ me, backup, reload }) {
  const check = useAction(async () => {
    const { ok } = await post(`/api/admin/backups/${backup.id}/verify`);
    say(ok ? 'النسخة سليمة.' : 'في النسخة مشكلة.');
    await reload();
  });
  return html`<li class="record"><div><strong>${showTime(backup.at, me.zone)}</strong><small>${backup.rows} صفاً | ${Math.max(1, Math.round(backup.size / 1024))} KB</small>
      ${backup.checkedAt && html`<small class=${backup.ok ? 'good' : 'error'}>${backup.ok ? 'سليمة' : backup.problem}، فُحصت ${showTime(backup.checkedAt, me.zone)}</small>`}<${Problem} error=${check.error} /></div>
    <div class="actions"><${Button} kind="quiet" busy=${check.busy} onClick=${check.run}>فحص<//>
    <${FileLink} class="button quiet" url=${`/api/admin/backups/${backup.id}/file`} name=${`نسخة احتياطية ${localNow(backup.at, me.zone).day}.json.gz`} type="file"><${Icon} name="download-simple" />تنزيل<//></div></li>`;
}

const LATE = 8 * 86400e3; // one is due every Friday

/** Fills a new, empty database from a backup in storage. The server refuses it anywhere else. */
function Restore({ me, signOut }) {
  const { data, error, reload } = useLoad('/api/admin/restore');
  const [file, setFile] = useState('');
  const [password, setPassword] = useState('');
  const restore = useAction(async file => {
    if (!file) throw new Error('اختر النسخة التي تريد استرجاعها.');
    if (!password) throw new Error('اكتب كلمة مرورك للتأكيد.');
    await post('/api/admin/restore', { file, secret: await stretch(me.user.username, password) });
    setPassword('');
    say('استُرجعت النسخة. ادخل الآن بحسابك الذي في النسخة.');
    await signOut();
  });
  const chosen = file || data?.files[0]?.file || '';
  return html`<details class="panel"><summary>استرجاع نسخة</summary><div class="stack">
    <${Problem} error=${error} retry=${reload} />${!data && !error && html`<${Loading} />`}
    ${data && !data.isNew && html`<p class="muted">الاسترجاع يملأ قاعدة بيانات جديدة فارغة فقط، فلا يمسح أي تسجيل أو أسبوع مؤرشف. هذه القاعدة فيها بيانات، فلا حاجة له الآن.</p>
      <p class="muted">إذا ضاعت البيانات: أنشئ قاعدة بيانات جديدة، ثم الحساب الأول، ثم ادخل به وارجع إلى هنا.</p>`}
    ${data?.isNew && !data.files.length && html`<${Empty} title="لا ملفات نسخ في التخزين">لا يوجد ما يُسترجع.<//>`}
    ${data?.isNew && data.files.length > 0 && html`<form class="stack" onSubmit=${event => { event.preventDefault(); }}>
      <${Note} tone="warn" icon="warning-circle"><p>يحلّ محتوى النسخة محل هذه القاعدة الجديدة، ويُحذف حسابك المؤقت هذا. بعدها تدخل بحسابك القديم الذي في النسخة.</p><//>
      <${Field} label="النسخة"><select dir="ltr" value=${chosen} onChange=${event => setFile(event.target.value)}>
        ${data.files.map(stored => html`<option key=${stored.file} value=${stored.file}>${stored.file.slice(0, 10)} | ${Math.max(1, Math.round(stored.size / 1024))} KB</option>`)}</select><//>
      <${Field} label="كلمة مرورك" hint="للتأكيد أنك أنت."><input type="password" dir="ltr" autocomplete="current-password" value=${password} onInput=${event => setPassword(event.target.value)} /><//>
      <${Problem} error=${restore.error} />
      <${Confirm} label="استرجاع النسخة" question=${`تُسترجع نسخة ${chosen.slice(0, 10)} ويخرج الجميع من النظام.`} yes="نعم، استرجعها" busy=${restore.busy} run=${() => restore.run(chosen)} />
    </form>`}</div></details>`;
}

export function Backups({ me, signOut }) {
  const { data, error, reload } = useLoad('/api/admin/backups');
  const make = useAction(async () => {
    await post('/api/admin/backups');
    say('حُفظت نسخة جديدة.');
    await reload();
  });
  return html`<${Title} sub="تُصنع واحدة تلقائياً كل جمعة">النسخ الاحتياطية<//>
    <${Problem} error=${error} retry=${reload} />${!data && !error && html`<${Loading} />`}
    ${data && html`<${Problem} error=${make.error} /><${Button} icon="database" busy=${make.busy} onClick=${make.run}>نسخة جديدة الآن<//>
      ${data.backups[0]?.at < Date.now() - LATE && html`<${Note} tone="warn" icon="warning-circle"><p>آخر نسخة مضى عليها أكثر من أسبوع. النسخة التلقائية لم تُصنع، فاصنع واحدة الآن.</p><//>`}
      ${data.backups.length ? html`<ul class="records">${data.backups.map(backup => html`<${Backup} key=${backup.id} me=${me} backup=${backup} reload=${reload} />`)}</ul>` : html`<${Empty} title="لا نسخ بعد">اصنع الأولى الآن، أو انتظر الجمعة.<//>`}
      <${Restore} me=${me} signOut=${signOut} />`}`;
}

const zones = () => { const all = Intl.supportedValuesOf?.('timeZone') ?? []; return all.includes('Asia/Baghdad') ? all : ['Asia/Baghdad', ...all]; };

export function Settings({ changed }) {
  const { data, error, reload } = useLoad('/api/admin/settings');
  const [form, setForm] = useState(null);
  useEffect(() => { if (data) setForm(data); }, [data]);
  const save = useAction(async () => {
    await put('/api/admin/settings', form);
    say('حُفظت الإعدادات.');
    await changed();
  });
  return html`<${Title}>الإعدادات<//><${Problem} error=${error} retry=${reload} />${!form && !error && html`<${Loading} />`}
    ${form && html`<form class="panel" onSubmit=${event => { event.preventDefault(); save.run(); }}>
      <${Field} label="اسم المؤسسة" hint="يظهر في أعلى النظام وفي كل تقرير."><input required maxlength="80" value=${form.orgName} onInput=${event => setForm({ ...form, orgName: event.target.value })} /><//>
      <${Field} label="المنطقة الزمنية" hint="تحدد متى يبدأ اليوم ومتى يُحفظ التقرير اليومي."><select dir="ltr" value=${form.timeZone} onChange=${event => setForm({ ...form, timeZone: event.target.value })}>
        ${[...new Set([form.timeZone, ...zones()])].map(zone => html`<option key=${zone} value=${zone}>${zone}</option>`)}</select><//>
      <${Problem} error=${save.error} /><${Button} type="submit" busy=${save.busy}>حفظ<//></form>`}`;
}
