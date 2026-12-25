import { html, useEffect, useRef, useState } from '../../vendor/preact-htm.js';
import { get } from '../api.js';
import { Button, Empty, EntryContent, EntryHead, Field, Loading, Problem, Title, useLoad } from '../ui.js';

const BLANK = { q: '', team: '', user: '', from: '', to: '' };
let kept = BLANK; // so going back from an entry finds the same search

const query = filters => new URLSearchParams(Object.entries(filters).filter(([, value]) => value.trim())).toString();

export function Archive() {
  const [filters, setFilters] = useState(kept);
  const [asked, setAsked] = useState(kept);
  const [found, setFound] = useState({ entries: null, next: null, error: null, busy: true });
  const lists = useLoad('/api/archive/filters');
  const turn = useRef(0);
  const set = field => event => { kept = { ...filters, [field]: event.target.value }; setFilters(kept); };

  // Waits until typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setAsked(filters), 350);
    return () => clearTimeout(timer);
  }, [filters]);

  const search = async before => {
    const mine = ++turn.current;
    setFound(old => ({ ...old, busy: true, error: null }));
    try {
      const page = await get(`/api/archive?${query({ ...asked, before: before ?? '' })}`);
      if (mine === turn.current) setFound(old => ({ entries: before ? [...old.entries, ...page.entries] : page.entries, next: page.next, error: null, busy: false }));
    } catch (error) {
      if (mine === turn.current) setFound(old => ({ ...old, error, busy: false }));
    }
  };
  useEffect(() => { search(); return () => { turn.current++; }; }, [asked]);

  const narrowed = Object.values(asked).some(Boolean);
  return html`<${Title} sub="كل ما اعتمده المدير">الأرشيف<//>
    <form class="panel" role="search" onSubmit=${event => { event.preventDefault(); setAsked(filters); }}>
      <${Field} label="ابحث بكلمة أو رقم وثيقة أو اسم"><input type="search" enterkeyhint="search" maxlength="200" value=${filters.q} onInput=${set('q')} /><//>
      <details open=${Boolean(filters.team || filters.user || filters.from || filters.to)}><summary>تضييق البحث</summary><div class="pair">
        <${Field} label="الفريق"><select value=${filters.team} onChange=${set('team')}><option value="">كل الفرق</option>${lists.data?.teams.map(team => html`<option key=${team.id} value=${String(team.id)}>${team.name}</option>`)}</select><//>
        <${Field} label="الشخص"><select value=${filters.user} onChange=${set('user')}><option value="">الجميع</option>${lists.data?.people.map(person => html`<option key=${person.id} value=${String(person.id)}>${person.name}</option>`)}</select><//>
        <${Field} label="من تاريخ"><input type="date" value=${filters.from} onInput=${set('from')} /><//>
        <${Field} label="إلى تاريخ"><input type="date" value=${filters.to} onInput=${set('to')} /><//></div>
        <${Problem} error=${lists.error} retry=${lists.reload} /></details>
    </form>
    <${Problem} error=${found.error} retry=${() => search()} />
    ${!found.entries && found.busy && html`<${Loading} />`}
    ${found.entries?.length === 0 && !found.busy && (narrowed
      ? html`<${Empty} title="لا نتيجة بهذا البحث">جرّب كلمة أقصر أو امسح التضييق.<//><${Button} kind="quiet" onClick=${() => { kept = BLANK; setFilters(BLANK); }}>مسح البحث<//>`
      : html`<${Empty} title="الأرشيف فارغ">يدخله كل تسجيل بعد أن يعتمده المدير.<//>`)}
    <div class="stack" aria-busy=${found.busy ? 'true' : undefined}>${found.entries?.map(entry => html`<article class="panel" key=${entry.id}><${EntryHead} entry=${entry} link /><${EntryContent} entry=${entry} /></article>`)}</div>
    ${found.next && html`<${Button} kind="quiet" busy=${found.busy} onClick=${() => search(found.next)}>المزيد<//>`}`;
}
