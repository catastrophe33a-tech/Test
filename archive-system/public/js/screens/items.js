import { html } from '../../vendor/preact-htm.js';
import { CATEGORIES } from '../labels.js';
import { Attachment, Button, Field, Icon } from '../ui.js';

export const newItem = kind => ({ id: crypto.randomUUID(), kind, title: '', detail: '', ref: '', category: '', files: [] });
const isBlank = item => !item.title.trim() && !item.detail.trim() && !item.ref.trim() && !item.files.length;
/** What is sent to the server. Rows nobody wrote in are left out. */
export const toSend = items => items.filter(item => !isBlank(item)).map(({ files, ...item }) => item);

const Files = ({ item, attach, removeFile }) => (item.files.length > 0 || attach) && html`<div class="files">
  ${item.files.map(file => html`<div class="file-row" key=${file.id}><${Attachment} file=${file} />
    ${removeFile && html`<button type="button" class="button quiet small" aria-label=${`حذف الملف ${file.name}`} onClick=${() => removeFile(file)}><${Icon} name="x" size=${16} /></button>`}</div>`)}
  ${attach && html`<label class="button quiet attach"><${Icon} name="paperclip" />أرفق ملفاً
    <input type="file" accept="application/pdf,image/png,image/jpeg" onChange=${event => { const [file] = event.target.files; event.target.value = ''; if (file) attach(item, file); }} /></label><small>PDF أو صورة PNG أو JPG، حتى 10 MB</small>`}
</div>`;

/** The day's report: one text and its files. */
const Report = ({ item, set, attach, removeFile }) => html`<li class="item report">
  <${Field} label="نص التقرير" hint="اكتب ما عملته اليوم كما ترسله للمدير."><textarea rows="8" maxlength="8000" value=${item.detail} onInput=${event => set({ ...item, detail: event.target.value })}></textarea><//>
  <${Files} item=${item} attach=${attach} removeFile=${removeFile} />
</li>`;

function Item({ item, number, set, remove, attach, removeFile }) {
  if (item.kind === 'report') return html`<${Report} item=${item} set=${set} attach=${attach} removeFile=${removeFile} />`;
  const input = field => event => set({ ...item, [field]: event.target.value });
  const isDocument = item.kind === 'document';
  const name = isDocument ? 'الوثيقة' : 'المهمة';
  return html`<li class="item">
    <div class="item-head"><h3>${name} ${number}</h3>
      <button type="button" class="button quiet small" aria-label=${`حذف ${name} ${number}`} onClick=${remove}><${Icon} name="trash" /></button></div>
    <${Field} label=${isDocument ? 'عنوان الوثيقة' : 'ماذا أنجزت؟'}><input maxlength="200" value=${item.title} onInput=${input('title')} /><//>
    ${isDocument && html`<div class="pair">
      <${Field} label="رقم الوثيقة"><input maxlength="60" value=${item.ref} onInput=${input('ref')} /><//>
      <${Field} label="التصنيف"><select value=${item.category} onChange=${input('category')}>
        <option value="">بلا تصنيف</option>${CATEGORIES.map(category => html`<option key=${category} value=${category}>${category}</option>`)}
        ${item.category && !CATEGORIES.includes(item.category) && html`<option value=${item.category}>${item.category}</option>`}</select><//></div>`}
    <${Field} label="التفاصيل (اختياري)"><textarea rows="2" maxlength="2000" value=${item.detail} onInput=${input('detail')}></textarea><//>
    ${isDocument && html`<${Files} item=${item} attach=${attach} removeFile=${removeFile} />`}
  </li>`;
}

/** What one day holds: its report, or the tasks and documents written before reports. The registrar writes with it and the manager corrects with it. */
export function ItemsEditor({ items, change, attach, removeFile }) {
  const counts = { task: 0, document: 0, report: 0 };
  const isReport = items.some(item => item.kind === 'report');
  return html`
    <ol class="items">${items.map(item => html`<${Item} key=${item.id} item=${item} number=${++counts[item.kind]} attach=${attach} removeFile=${removeFile}
      set=${next => change(items.map(other => other.id === item.id ? next : other))} remove=${() => change(items.filter(other => other.id !== item.id))} />`)}</ol>
    ${!isReport && html`<div class="actions add">
      <${Button} kind="quiet" icon="plus" onClick=${() => change([...items, newItem('task')])}>مهمة<//>
      <${Button} kind="quiet" icon="plus" onClick=${() => change([...items, newItem('document')])}>وثيقة<//>
    </div>`}`;
}
