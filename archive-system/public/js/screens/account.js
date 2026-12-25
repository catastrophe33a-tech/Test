import { html, useState } from '../../vendor/preact-htm.js';
import { post } from '../api.js';
import { ROLES } from '../labels.js';
import { MIN_LENGTH, stretch } from '../password.js';
import { platform } from '../platform.js';
import { Button, Confirm, Field, Icon, Note, Problem, Title, useAction } from '../ui.js';

const ROLE_ICONS = { registrar: 'note-pencil', manager: 'stamp', archivist: 'archive', founder: 'chart-bar', tech: 'gear-six' };

const Password = ({ label, hint, value, onInput, autocomplete, shown }) => html`
  <${Field} label=${label} hint=${hint}><input type=${shown ? 'text' : 'password'} dir="ltr" required autocomplete=${autocomplete} value=${value} onInput=${event => onInput(event.target.value)} /><//>`;

const Show = ({ shown, set }) => html`<label class="check"><input type="checkbox" checked=${shown} onChange=${event => set(event.target.checked)} /><span>إظهار ما أكتبه</span></label>`;

// The intro shows once per opening of the app, before the sign-in; signing out goes straight back to the sign-in.
let introSeen = false;

// Words come in one by one, then the logo, then the button. Each piece gets its turn as --i, and the CSS waits that many steps.
const LINES = [['h1', 'نظام الفريق التنظيمي'], ['p', 'تقرير يومي من كل عضو، مع ملفاته.', 'يعتمده المدير، ويُحفظ في أرشيف كل أسبوع.']];

export function Intro({ go }) {
  let turn = 0;
  const words = text => text.split(' ').map(word => html`<span class="word" style=${{ '--i': turn++ }}>${word} </span>`);
  const [[, heading], [, ...lines]] = LINES;
  const title = words(heading);
  const text = lines.map((line, index) => html`${index > 0 && html`<br />`}${words(line)}`);
  return html`<main class="intro">
    <h1>${title}</h1>
    <p class="intro-text">${text}</p>
    <div class="intro-mark" role="img" aria-label="شعار الفريق التنظيمي" style=${{ '--i': turn++ }}></div>
    <div class="intro-go" style=${{ '--i': turn + 3 }}><${Button} icon="caret-left" onClick=${go}>الدخول<//></div>
  </main>`;
}

export function Login({ done }) {
  const [intro, setIntro] = useState(!introSeen);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const signIn = useAction(async secret => {
    await post('/api/login', secret ?? { username, secret: await stretch(username, password) });
    await done();
  });
  const form = html`<form class=${platform.accounts ? '' : 'panel'} onSubmit=${event => { event.preventDefault(); signIn.run(); }}>
      <${Field} label="اسم المستخدم"><input dir="ltr" required autocomplete="username" autocapitalize="none" spellcheck="false" value=${username} onInput=${event => setUsername(event.target.value)} /><//>
      <${Password} label="كلمة المرور" autocomplete="current-password" value=${password} onInput=${setPassword} shown=${shown} />
      <${Show} shown=${shown} set=${setShown} />
      ${!platform.accounts && html`<${Problem} error=${signIn.error} />`}
      <${Button} type="submit" busy=${signIn.busy}>دخول<//>
      <p class="muted">نسيت كلمة المرور؟ يعطيك المدير التقني واحدة مؤقتة.</p>
    </form>`;
  if (intro) return html`<${Intro} go=${() => { introSeen = true; setIntro(false); }} />`;
  if (!platform.accounts) return html`<main class="login"><h1>نظام الفريق التنظيمي</h1>${form}</main>`;
  return html`<main class="login">
    <h1>نظام الفريق التنظيمي</h1>
    <section class="panel"><h2>${platform.accounts.length === 1 ? 'ادخل بحسابك' : 'ادخل بأي حساب'}</h2>
      <p class="muted">نسخة تجريبية ببيانات غير حقيقية. ما تكتبه فيها يبقى في هذا المتصفح فقط.</p>
      <div class="accounts">${platform.accounts.map(account => html`<button type="button" key=${account.username} disabled=${signIn.busy} onClick=${() => signIn.run(account)}>
        <${Icon} name=${ROLE_ICONS[account.role] ?? 'users-three'} size=${24} /><strong>${account.title}</strong><small>${account.about}</small></button>`)}</div></section>
    <${Problem} error=${signIn.error} />
    <details class="panel"><summary>دخول بحساب أنشأته أنت</summary>${form}</details>
  </main>`;
}

export function PasswordForm({ me, done }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const save = useAction(async () => {
    if (next.length < MIN_LENGTH) throw new Error(`كلمة المرور الجديدة ${MIN_LENGTH} أحرف على الأقل.`);
    if (next !== again) throw new Error('الكلمتان الجديدتان غير متطابقتين.');
    const { username } = me.user;
    await post('/api/password', { current: await stretch(username, current), next: await stretch(username, next) });
    setCurrent(''); setNext(''); setAgain('');
    await done();
  });
  return html`<form class="panel" onSubmit=${event => { event.preventDefault(); save.run(); }}>
    <h2>تغيير كلمة المرور</h2>
    <input class="hidden" type="text" autocomplete="username" value=${me.user.username} readonly tabindex="-1" aria-hidden="true" />
    <${Password} label=${me.user.mustChange ? 'كلمة المرور المؤقتة' : 'كلمة المرور الحالية'} autocomplete="current-password" value=${current} onInput=${setCurrent} shown=${shown} />
    <${Password} label="كلمة المرور الجديدة" hint=${`${MIN_LENGTH} أحرف على الأقل. جملة قصيرة تتذكرها أفضل من كلمة معقدة.`} autocomplete="new-password" value=${next} onInput=${setNext} shown=${shown} />
    <${Password} label="أعد كتابة الجديدة" autocomplete="new-password" value=${again} onInput=${setAgain} shown=${shown} />
    <${Show} shown=${shown} set=${setShown} />
    <${Problem} error=${save.error} />
    <${Button} type="submit" busy=${save.busy}>حفظ كلمة المرور<//>
  </form>`;
}

export const FirstPassword = ({ me, done, signOut }) => html`<main class="login">
  <h1>أهلاً ${me.user.name}</h1>
  <${Note}><p>كلمة المرور التي دخلت بها مؤقتة. اختر كلمة خاصة بك لتبدأ العمل.</p><//>
  <${PasswordForm} me=${me} done=${done} />
  <${Button} kind="quiet" onClick=${signOut}>خروج<//></main>`;

export const Account = ({ me, done, signOut }) => html`
  <${Title} sub=${[ROLES[me.user.role], me.user.team].filter(Boolean).join(' | ')}>${me.user.name}<//>
  <${PasswordForm} me=${me} done=${done} />
  ${platform.reset && html`<section class="panel"><h2>النسخة التجريبية</h2><p class="muted">يمسح ما غيّرته ويعيد البيانات التجريبية كما كانت.</p>
    <${Confirm} label="إعادة البيانات التجريبية" question="سيُمسح كل ما أضفته أو غيّرته في هذه النسخة." yes="نعم، أعدها" run=${platform.reset} /></section>`}
  <${Button} kind="quiet" onClick=${signOut}>تسجيل الخروج<//>`;
