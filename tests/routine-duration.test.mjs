// Tests de C72 (routine-duration.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../routine-duration.js');
const M = 60000;
const w = (rid, start, min) => ({ routineId: rid, start, end: start + min * M });

test('sin datos o sin veces de esa rutina: nada', () => {
  assert.equal(R.estimate([], 'r1'), null);
  assert.equal(R.estimate([w('r2', 0, 50)], 'r1'), null);
  assert.equal(R.text(null), '');
});

test('una vez y media de las 3 últimas', () => {
  assert.equal(R.estimate([w('r1', 0, 52)], 'r1'), 50);
  const list = [w('r1', 1, 40), w('r1', 2, 60), w('r1', 3, 55), w('r1', 4, 50)];   // la más vieja (40) no entra
  assert.equal(R.estimate(list, 'r1'), 55);
  assert.equal(R.text(55), '≈ 55 min');
  assert.equal(R.text(95), '≈ 1 h 35 min');
  assert.equal(R.text(60), '≈ 1 h');
});

test('entrenos de más de 4 h (olvido de «Terminar») no cuentan', () => {
  assert.equal(R.estimate([w('r1', 1, 600), w('r1', 2, 45)], 'r1'), 45);
  assert.equal(R.estimate([w('r1', 1, 600)], 'r1'), null);
});
