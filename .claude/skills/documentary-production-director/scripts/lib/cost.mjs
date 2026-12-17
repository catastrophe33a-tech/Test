// Append-only, hash-chained cost & approval ledger. The director itself never spends: anything that could
// consume credits must pass `gate()` for an item the user explicitly approved.
import fs from 'node:fs';
import {readJSON, writeJSON, sha256, hashObj, now, die} from './util.mjs';

const empty = () => ({version: 1, unit: 'credits', budgetLimit: 0, entries: []});
export const load = (f) => (fs.existsSync(f) ? readJSON(f) : empty());
const entryHash = (e) => sha256(JSON.stringify({...e, hash: undefined}));

function push(f, led, e) {
  const prev = led.entries.at(-1);
  const entry = {seq: led.entries.length + 1, ts: now(), prev: prev?.hash ?? null, ...e};
  entry.hash = entryHash(entry);
  led.entries.push(entry);
  writeJSON(f, led);
  return entry;
}
export function verifyChain(led) {
  let prev = null;
  for (const e of led.entries) {
    if (e.prev !== prev || e.hash !== entryHash(e)) return `ledger tampered at entry ${e.seq}`;
    prev = e.hash;
  }
  return null;
}
const itemOf = (led, id) => [...led.entries].reverse().find((e) => e.type === 'request' && e.item.id === id)?.item;
const itemHash = (i) => hashObj({id: i.id, tool: i.tool, description: i.description, scene: i.scene, estimate: i.estimate, unit: i.unit, paid: i.paid});
const decision = (led, id) => [...led.entries].reverse().find((e) => (e.type === 'approve' || e.type === 'decline') && e.itemId === id);
export const isPaid = (i) => i.paid !== false; // "unknown" counts as paid

export function request(f, item) {
  const led = load(f); const bad = verifyChain(led); if (bad) die(bad);
  if (!item.id || !item.tool || !item.description) die('cost request needs id, tool, description');
  const it = {unit: led.unit, paid: 'unknown', estimate: null, scene: null, ...item};
  return push(f, led, {type: 'request', item: it, itemHash: itemHash(it)});
}
// Counts each item once, and only while its latest decision is an approval of its CURRENT contents (a re-quoted item loses its approval).
export function approvedTotal(led, except = null) {
  const ids = [...new Set(led.entries.filter((e) => e.type === 'approve').map((e) => e.itemId))].filter((id) => id !== except);
  return ids.reduce((sum, id) => { const it = itemOf(led, id); const d = decision(led, id); return sum + (it && d?.type === 'approve' && d.itemHash === itemHash(it) && isPaid(it) ? (it.estimate ?? 0) : 0); }, 0);
}
export function approve(f, id, note) {
  const led = load(f); const bad = verifyChain(led); if (bad) die(bad);
  if (!note) die('approval needs --note quoting the user\'s explicit approval');
  const it = itemOf(led, id); if (!it) die(`no such cost item ${id}`);
  if (isPaid(it) && it.estimate == null) die(`${id}: paid item has no cost estimate; add one before approving`);
  const total = approvedTotal(led, id) + (isPaid(it) ? it.estimate : 0);
  if (total > led.budgetLimit) die(`approving ${id} would bring approved spend to ${total} ${led.unit}, above the budget limit ${led.budgetLimit}. The user must raise it first: cost budget --limit N --note "..."`);
  return push(f, led, {type: 'approve', itemId: id, itemHash: itemHash(it), note});
}
export const decline = (f, id, note = '') => { const led = load(f); if (!itemOf(led, id)) die(`no such cost item ${id}`); return push(f, led, {type: 'decline', itemId: id, note}); };
export function budget(f, limit, note) {
  const led = load(f); if (!note) die('budget change needs --note quoting the user');
  led.budgetLimit = limit; return push(f, led, {type: 'budget', limit, note});
}
export function spend(f, id, amount, note = '') {
  const led = load(f); const g = gate(f, id); if (!g.ok) die(g.reason);
  return push(f, led, {type: 'spend', itemId: id, amount, note});
}
export function gate(f, id) {
  const led = load(f); const bad = verifyChain(led); if (bad) return {ok: false, reason: bad};
  const it = itemOf(led, id); if (!it) return {ok: false, reason: `unknown cost item ${id}: request it first`};
  if (!isPaid(it)) return {ok: true, reason: 'free item', item: it};
  const d = decision(led, id);
  if (!d || d.type !== 'approve') return {ok: false, reason: `${id}: not approved by the user (${d?.type ?? 'pending'})`};
  if (d.itemHash !== itemHash(it)) return {ok: false, reason: `${id}: item changed after approval; re-approve`};
  return {ok: true, reason: 'approved', item: it};
}
export function status(f) {
  const led = load(f);
  const ids = [...new Set(led.entries.filter((e) => e.type === 'request').map((e) => e.item.id))];
  return {
    unit: led.unit, budgetLimit: led.budgetLimit, approvedEstimate: approvedTotal(led),
    spent: led.entries.filter((e) => e.type === 'spend').reduce((s, e) => s + e.amount, 0),
    chain: verifyChain(led) ?? 'ok',
    items: ids.map((id) => { const it = itemOf(led, id); const g = gate(f, id); return {id, tool: it.tool, scene: it.scene, paid: it.paid, estimate: it.estimate, state: g.ok ? (isPaid(it) ? 'approved' : 'free') : (decision(led, id)?.type ?? 'pending')}; }),
  };
}
