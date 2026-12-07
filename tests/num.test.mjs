// Tests de num.js (C60) y del 1RM único de gymcalc.js (C59). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
