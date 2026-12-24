// Run with: node --test "birthday/test/*.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (name) => fs.readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const model = JSON.parse(read('model.json'));
const Scene = new Function('fetch', read('scene.js') + ';return Scene')(async () => ({ json: async () => model }));

// What the language of the graphics card (GLSL ES 3.00, section 4.5.4) assumes where a program does not say how precise its numbers are.
const ASSUMED = { vertex: { float: 'highp', int: 'highp', sampler2D: 'lowp' }, fragment: { int: 'mediump', sampler2D: 'lowp' } };
const KIND = { vec2: 'float', vec3: 'float', vec4: 'float', mat4: 'float' };
function shared(source, half) {
  const level = { ...ASSUMED[half] }, found = {};
  for (const [, set, kind, own, type, names] of source.matchAll(/\bprecision\s+(\w+)\s+(\w+)\s*;|\buniform\s+(?:(lowp|mediump|highp)\s+)?(\w+)\s+([^;]+);/g)) {
    if (set) level[kind] = set; else for (const name of names.split(',')) found[name.replace(/\[.*/, '').trim()] = own || level[KIND[type] || type];
  }
  return found;
}

// A graphics card as strict as the ones in phones: it refuses a program whose two halves read the same value with different precision.
// It stops the scene once all programs are made, because the rest needs a real browser.
const DONE = Error('all programs were made');
function phone({ refuse } = {}) {
  const programs = [], own = {
    createProgram: () => { const p = { clash: [] }; programs.push(p); return p; }, createShader: (half) => ({ half }), shaderSource: (s, text) => { s.text = text; }, attachShader: (p, s) => { p[s.half] = shared(s.text, s.half); },
    linkProgram: (p) => { p.clash = refuse ? [refuse] : Object.keys(p.vertex).filter((k) => k in p.fragment && p.vertex[k] !== p.fragment[k]); },
    getShaderParameter: () => true, getProgramParameter: (p, what) => (what === 'LINK_STATUS' ? !p.clash.length : 0), getProgramInfoLog: (p) => p.clash.join(), isContextLost: () => false,
    createVertexArray: () => { throw DONE; }, VERTEX_SHADER: 'vertex', FRAGMENT_SHADER: 'fragment', LINK_STATUS: 'LINK_STATUS'
  };
  const gl = new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => undefined) });
  return { programs, canvas: { style: {}, getContext: () => gl } };
}

test('a phone accepts all six drawing programs of the cake', async () => {
  const { programs, canvas } = phone(); await Scene.create(canvas, {}, {}).catch(() => {});
  assert.deepEqual(programs.map((p) => p.clash), [[], [], [], [], [], []]);
});

test('the scene gives up when the graphics card refuses a program, so that the page can show its pictures', async () => {
  await assert.rejects(Scene.create(phone({ refuse: 'refused by the card' }).canvas, {}, {}), /refused by the card/);
});
