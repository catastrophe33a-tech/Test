import fs from 'node:fs';
import path from 'node:path';
import {LIBRARY_DIR, PROJECTS_DIR, readJSON, writeJSON, exists, fileSha, fail, today, slugify} from './util.mjs';
import {isCustom, virtualReel} from './custom.mjs';

/**
 * Asset & project library. library/catalog.json records every reusable asset with licence and credit,
 * so a photo or clip can never be used without its provenance. Files live in library/assets/<kind>/.
 */
export const KINDS = ['logos', 'photos', 'cutouts', 'textures', 'maps', 'audio/music', 'audio/sfx', 'audio/vo', 'footage', 'collage'];
export const LICENCES = ['own', 'licensed', 'cc-by', 'cc-by-sa', 'cc0', 'public-domain', 'government-public', 'press-handout', 'collage-broll-explainers', 'unknown'];

const catalogPath = () => path.join(LIBRARY_DIR(), 'catalog.json');
export const loadCatalog = () => (exists(catalogPath()) ? readJSON(catalogPath()) : {assets: []});

export function addAsset(file, {kind, licence, credit = '', tags = [], description = '', source = '', id, copy = true}) {
  if (!exists(file)) fail(`file not found: ${file}`);
  if (!KINDS.includes(kind)) fail(`kind must be one of ${KINDS.join(', ')}`);
  if (!LICENCES.includes(licence)) fail(`licence must be one of ${LICENCES.join(', ')}`);
  if (licence === 'unknown') fail('refusing to catalogue an asset with unknown licence: find the rights holder first');
  if (['licensed', 'cc-by', 'cc-by-sa', 'press-handout', 'government-public'].includes(licence) && !credit) fail(`licence ${licence} requires --credit`);
  const cat = loadCatalog();
  const hash = fileSha(file);
  const dup = cat.assets.find((a) => a.sha256 === hash);
  if (dup) return {asset: dup, duplicate: true};
  const name = path.basename(file);
  const rel = path.join('assets', kind, name);
  const dest = path.join(LIBRARY_DIR(), rel);
  if (copy) { fs.mkdirSync(path.dirname(dest), {recursive: true}); if (exists(dest)) fail(`library already has a different file at ${rel}`); fs.copyFileSync(file, dest); }
  const asset = {id: id ?? `${slugify(path.parse(name).name) || 'asset'}-${hash.slice(0, 6)}`, kind, file: rel, sha256: hash, bytes: fs.statSync(file).size,
    licence, credit, source, tags, description, added: today(), usedIn: []};
  cat.assets.push(asset);
  writeJSON(catalogPath(), cat);
  return {asset, duplicate: false};
}

export function searchAssets({q, kind, tag} = {}) {
  const needle = q ? q.toLowerCase() : null;
  return loadCatalog().assets.filter((a) => (!kind || a.kind === kind) && (!tag || a.tags.includes(tag))
    && (!needle || [a.id, a.description, a.credit, ...a.tags].join(' ').toLowerCase().includes(needle)));
}

/** Copy a catalogued asset into a project and record the usage (provenance travels with the file). */
export function useAsset(id, projectDir, destRel) {
  const cat = loadCatalog();
  const a = cat.assets.find((x) => x.id === id) ?? fail(`asset not found: ${id}`);
  const dest = path.join(projectDir, destRel ?? path.join(a.kind.startsWith('audio') ? a.kind : a.kind === 'footage' || a.kind === 'collage' ? 'broll' : 'assets', path.basename(a.file)));
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  fs.copyFileSync(path.join(LIBRARY_DIR(), a.file), dest);
  const slug = path.basename(projectDir);
  if (!a.usedIn.includes(slug)) a.usedIn.push(slug);
  writeJSON(catalogPath(), cat);
  const credits = path.join(projectDir, 'credits.json');
  const c = exists(credits) ? readJSON(credits) : {assets: []};
  if (!c.assets.some((x) => x.id === a.id)) c.assets.push({id: a.id, file: path.relative(projectDir, dest), licence: a.licence, credit: a.credit, source: a.source});
  writeJSON(credits, c);
  return path.relative(projectDir, dest);
}

/** Index of all projects with status (for the project library view). */
export function projectIndex(statusOf) {
  const dir = PROJECTS_DIR();
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((d) => exists(path.join(dir, d, 'reel.json')) || isCustom(path.join(dir, d))).sort().map((d) => {
    const pj = exists(path.join(dir, d, 'project.json')) ? readJSON(path.join(dir, d, 'project.json')) : {};
    const custom = !exists(path.join(dir, d, 'reel.json'));
    const reel = custom ? virtualReel(path.join(dir, d)) : readJSON(path.join(dir, d, 'reel.json'));
    return {slug: d, title: reel.meta?.title ?? pj.title, template: custom ? `custom:${pj.composition}` : reel.meta?.template, category: reel.meta?.category ?? (reel.meta?.label ? `(${reel.meta.label})` : null), synthetic: !!(pj.synthetic || reel.meta?.synthetic), ...(statusOf ? statusOf(path.join(dir, d)) : {})};
  });
}
