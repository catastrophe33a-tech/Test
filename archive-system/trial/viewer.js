// Shows a file of the trial, or offers to save it. A page inside Claude can neither print nor download by itself.

const PROBLEMS = {
  rate_limited: 'انتظر لحظة ثم حاول من جديد.',
  host_unavailable: 'تطبيق Claude على هذا الجهاز لا يحفظ الملفات. افتح هذه الصفحة في متصفح أو على اللابتوب.',
  too_large: 'الملف أكبر مما يقبله هذا الجهاز.'
};

// Outside Claude (the offline copy opened in a browser) the browser's own download does it.
function download(name, data) {
  const address = URL.createObjectURL(new Blob([data]));
  const link = Object.assign(document.createElement('a'), { href: address, download: name });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 60e3);
}

async function save(name, data) {
  if (!globalThis.claude) return download(name, data);
  const downloads = await globalThis.claude?.use('downloads').catch(() => null);
  if (!downloads) throw new Error('حفظ الملفات غير متاح هنا. افتح هذه الصفحة في متصفح على اللابتوب.');
  try {
    await downloads.save({ filename: name, data });
  } catch (error) {
    if (error?.code !== 'declined') throw new Error(PROBLEMS[error?.code] ?? 'تعذّر حفظ الملف هنا. افتح هذه الصفحة في متصفح على اللابتوب.');
  }
}

const dataUri = async path => {
  // The offline copy is one file, so its fonts come inside it.
  if (globalThis.TRIAL_ASSETS?.[path]) return globalThis.TRIAL_ASSETS[path];
  const blob = await (await fetch(new URL(`../public${path}`, import.meta.url))).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

// A saved print page has to work away from the server, so its fonts and its one script go inside it.
async function standalone(bytes) {
  let page = new TextDecoder().decode(bytes);
  for (const [, path] of [...page.matchAll(/url\((\/fonts\/[^)]+)\)/g)]) page = page.replace(`url(${path})`, `url(${await dataUri(path)})`);
  return page.replace('<script src="/js/print.js"></script>', "<script>document.getElementById('print').addEventListener('click', () => window.print());</script>");
}

const make = (tag, props) => Object.assign(document.createElement(tag), props);

export async function showPage({ bytes, name, type, mime }) {
  if (type === 'file') return save(name, bytes);
  const page = type === 'page' ? await standalone(bytes) : null;
  const address = page ? null : URL.createObjectURL(new Blob([bytes], { type: mime }));

  const dialog = make('dialog', { className: 'viewer' });
  dialog.setAttribute('aria-label', name);
  const problem = make('small', { className: 'error' });
  problem.setAttribute('role', 'alert');
  const keep = make('button', { type: 'button', className: 'button', textContent: 'حفظ' });
  keep.addEventListener('click', () => { problem.textContent = ''; save(name, page ?? bytes.slice()).catch(error => { problem.textContent = error.message; }); });
  const close = make('button', { type: 'button', className: 'button quiet', textContent: 'إغلاق' });
  close.addEventListener('click', () => dialog.close());
  const bar = make('div', { className: 'viewer-bar' });
  bar.append(keep, close, problem);
  // The frame runs no script, so the print button of the page is left out of what is shown.
  const shown = page
    ? make('iframe', { title: name, srcdoc: page.replace(/<button id="print".*?<\/button>/, '').replace(/<script>.*?<\/script>/, '') })
    : make('img', { alt: name, src: address });
  if (page) shown.setAttribute('sandbox', '');
  dialog.append(bar, shown);
  dialog.addEventListener('close', () => { dialog.remove(); if (address) URL.revokeObjectURL(address); });
  document.body.append(dialog);
  dialog.showModal();
}
