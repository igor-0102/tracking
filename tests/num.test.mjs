// Tests de num.js (C60) y del 1RM único de gymcalc.js (C59). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const N = require('../num.js');
const G = require('../gymcalc.js');
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('round1 redondea a un decimal', () => {
  assert.equal(N.round1(72.46), 72.5);
  assert.equal(N.round1(72.44), 72.4);
  assert.equal(N.round1(-1.26), -1.3);
  assert.equal(N.round1(0), 0);
  assert.equal(N.round1(5), 5);
});
test('forAndroid: las fechas en milisegundos no se pierden al pasar a la parte nativa', () => {
  // Como PluginCall.getDouble de Capacitor: un entero que no cabe en 32 bits cuenta como no enviado.
  const getDouble = v => { const n = JSON.parse(JSON.stringify(v)); return Number.isInteger(n) && Math.abs(n) > 0x7fffffff ? null : n; };
  const start = Date.UTC(2026, 11, 24, 10, 30), sent = N.forAndroid({ startMs: start, restEndMs: 0, count: 4321, kg: 80.4, title: 'Empuje', on: true, days: { a: start } });
  assert.equal(getDouble(start), null);
  assert.equal(Math.trunc(getDouble(sent.startMs)), start);
  assert.deepEqual({ ...sent, startMs: 0 }, { startMs: 0, restEndMs: 0, count: 4321, kg: 80.4, title: 'Empuje', on: true, days: { a: start } });
  assert.deepEqual(N.forAndroid(), {});
});
test('lo nativo se llama solo desde nativeCall, que pasa por forAndroid', () => {
  const web = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.js')), calls = web.flatMap(f => read(f).split('\n').filter(l => l.includes('nativePromise(')).map(l => [f, l]));
  assert.equal(calls.length, 1, calls.map(([f]) => f).join(', '));
  assert.match(calls[0][1], /Num\.forAndroid\(/);
});
test('e1rm (fórmula de Epley)', () => {
  assert.equal(G.e1rm(0, 5), 0);
  assert.equal(G.e1rm(100, 0), 0);
  assert.equal(G.e1rm(100, 1), 100);
  assert.ok(Math.abs(G.e1rm(100, 10) - 133.333) < 0.01);
});
test('nadie vuelve a copiar e1rm ni round1', () => {
  for (const f of ['gym.js', 'exercise-records.js', 'plateau.js', 'week-summary.js']) assert.doesNotMatch(read(f), /reps \/ 30/, f);
  for (const f of ['exercise-records.js', 'gym-routine-page.js', 'run-stats.js', 'shoes.js', 'weight-xlsx.js']) {
    assert.doesNotMatch(read(f), /round1 = /, f);
  }
});
