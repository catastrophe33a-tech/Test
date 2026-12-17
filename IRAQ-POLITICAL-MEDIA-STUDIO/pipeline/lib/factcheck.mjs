import {readJSON, writeJSON, exists, today, fail} from './util.mjs';

export const STATUSES = ['unverified', 'verified', 'disputed', 'false', 'removed'];

/** All [[cN]] claim ids in a script, in order of first appearance. */
export function claimsInScript(md) {
  const ids = [];
  for (const m of String(md).matchAll(/\[\[([a-z0-9_-]+)\]\]/gi)) if (!ids.includes(m[1])) ids.push(m[1]);
  return ids;
}

/**
 * Cross-check script, reel and claim log. Returns {ok, rows[], errors[], warnings[]}.
 * A reel passes the fact-check gate when every claim used in script or on screen is verified
 * (or disputed on a fact-check reel) and has at least one registered source.
 */
export function factcheckReport({script, reel, log}) {
  const errors = [];
  const warnings = [];
  const claims = log?.claims ?? {};
  const sources = log?.sources ?? {};
  const inScript = claimsInScript(script);
  const onScreen = new Map();
  for (const s of reel?.scenes ?? []) for (const c of s.claim ? [].concat(s.claim) : []) onScreen.set(c, [...(onScreen.get(c) ?? []), s.id]);
  const all = [...new Set([...inScript, ...onScreen.keys(), ...Object.keys(claims)])];
  const isFactcheckReel = reel?.meta?.format === 'factcheck' || reel?.meta?.label === 'factcheck';
  const isInvestigation = reel?.meta?.category === 'investigation';
  if (isInvestigation && !(log?.replies ?? []).length) errors.push('investigation: right of reply not logged (factcheck.json -> replies: [{party, requestedAt, channel, response}])');
  const rows = all.map((id) => {
    const c = claims[id];
    const row = {id, inScript: inScript.includes(id), scenes: onScreen.get(id) ?? [], status: c?.status ?? 'missing', sources: c?.sources ?? [], checkedBy: c?.checkedBy ?? ''};
    const used = row.inScript || row.scenes.length;
    if (!c) { errors.push(`${id}: used but not in factcheck.json`); return row; }
    if (!STATUSES.includes(c.status)) errors.push(`${id}: unknown status "${c.status}"`);
    if (!used) warnings.push(`${id}: in the log but not used in script or reel`);
    if (used) {
      const okStatus = c.status === 'verified' || (c.status === 'disputed' && isFactcheckReel) || (isFactcheckReel && ['false'].includes(c.status) && row.scenes.length);
      if (!okStatus) errors.push(`${id}: status "${c.status}" is not publishable`);
      if (!c.sources?.length) errors.push(`${id}: no source`);
      for (const s of c.sources ?? []) if (!sources[s]) errors.push(`${id}: source ${s} not registered in sources`);
      if (c.status === 'verified' && !c.checkedBy) errors.push(`${id}: verified without checkedBy`);
      if (c.status === 'disputed' && (c.sources?.length ?? 0) < 2) warnings.push(`${id}: disputed claims should cite at least two independent sources`);
      if (isInvestigation && (c.sources?.length ?? 0) < 2) errors.push(`${id}: investigation claims need at least two independent sources`);
      if (isInvestigation && (c.sources?.length ?? 0) >= 2 && new Set(c.sources.map((s) => sources[s]?.publisher)).size < 2) errors.push(`${id}: the two sources must come from different publishers`);
    }
    return row;
  });
  for (const [id, s] of Object.entries(sources)) if (!s.publisher || !s.title) warnings.push(`source ${id}: needs publisher and title`);
  return {ok: errors.length === 0, rows, errors, warnings};
}

/** Update a claim in factcheck.json. */
export function setClaim(file, id, {status, by, source, text, note}) {
  const log = exists(file) ? readJSON(file) : {claims: {}, sources: {}, replies: []};
  const c = (log.claims[id] ??= {text: '', status: 'unverified', sources: []});
  if (status) { if (!STATUSES.includes(status)) fail(`status must be one of ${STATUSES.join(', ')}`); c.status = status; }
  if (text) c.text = text;
  if (source && !c.sources.includes(source)) c.sources.push(source);
  if (by) { c.checkedBy = by; c.checkedAt = today(); }
  if (note) c.notes = note;
  writeJSON(file, log);
  return c;
}
