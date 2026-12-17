import path from 'node:path';
import {STUDIO, readJSON} from './util.mjs';

export const loadBrand = () => readJSON(path.join(STUDIO, 'brand', 'brand.json'));
export const loadCategories = () => readJSON(path.join(STUDIO, 'editorial', 'categories.json'));

const PLACEHOLDER = /your_handle|placeholder|\bTODO\b|lorem|example\.com|استوديو السياسة العراقية/i;

/** Production brand must be complete and placeholder-free; the handle must be identical everywhere. */
export function brandIssues(b = loadBrand()) {
  const issues = [];
  const prod = {account: b.account, name: b.name, handle: b.handle, logo: b.logo, exportMetadata: b.exportMetadata};
  const walk = (o, p) => {
    if (o && typeof o === 'object') { for (const [k, v] of Object.entries(o)) if (!k.startsWith('_')) walk(v, `${p}.${k}`); }
    else if (typeof o === 'string' && PLACEHOLDER.test(o)) issues.push(`${p.slice(1)} contains a placeholder: "${o}"`);
  };
  walk(prod, '');
  const h = b.account?.handle;
  if (!/^@[a-z0-9._]{1,30}$/.test(h ?? '')) issues.push(`account.handle "${h}" is not a valid handle`);
  for (const [k, v] of [['handle', b.handle], ['exportMetadata.comment', b.exportMetadata?.comment], ...Object.entries(b.account?.platforms ?? {}).map(([p, x]) => [`account.platforms.${p}.handle`, x.handle])]) {
    if (v !== h) issues.push(`${k} is "${v}", expected ${h}`);
  }
  if (!b.account?.displayName) issues.push('account.displayName missing');
  return issues;
}

/** Category + format of a reel, accepting the legacy single `label` (older and synthetic reels). */
export function categoryOf(meta = {}) {
  const C = loadCategories();
  if (meta.category) return {category: meta.category, format: meta.format ?? null, legacy: false};
  const l = meta.label;
  if (!l) return {category: null, format: null, legacy: false};
  if (C.categories[l]) return {category: l, format: null, legacy: true};
  if (C.formats[l]) return {category: null, format: l, legacy: true};
  return {category: null, format: null, legacy: true};
}

/** MP4 metadata for an export. Synthetic reels never carry the real brand. */
export function exportMetadata({synthetic = false, title} = {}) {
  const b = loadBrand();
  const m = synthetic ? b.synthetic.exportMetadata : b.exportMetadata;
  return {title: synthetic ? `SYNTHETIC TEST: ${title ?? ''}` : (title ?? ''), artist: m.artist, comment: m.comment, copyright: m.copyright, publisher: m.publisher};
}
