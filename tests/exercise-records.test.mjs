// Tests de los récords del ejercicio (C32). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../exercise-records.js');
const d = n => Date.UTC(2026, 0, n);
const S = (n, ...sets) => ({ date: d(n), sets: sets.map(([kg, reps, type = 'normal']) => ({ kg, reps, type })) });

test('mejor peso por repeticiones: el más alto con al menos N reps', () => {
  const t = R.repBests([S(1, [100, 5], [80, 10]), S(2, [110, 2])], 12);
  assert.equal(t.length, 12);
  assert.deepEqual(t[0], { reps: 1, kg: 110, date: d(2) });
  assert.deepEqual(t[2], { reps: 3, kg: 100, date: d(1) });
  assert.deepEqual(t[5], { reps: 6, kg: 80, date: d(1) });
  assert.deepEqual(t[10], { reps: 11, kg: null, date: null });
});
test('mejor peso por repeticiones: sin calentamientos y con empate gana la fecha más antigua', () => {
  const t = R.repBests([S(5, [100, 3]), S(2, [100, 3]), S(3, [140, 5, 'warmup'])], 5);
  assert.deepEqual(t[0], { reps: 1, kg: 100, date: d(2) });
  assert.equal(t[3].kg, null);
});
test('línea de tiempo: primera marca y cada mejora del 1RM o del peso máximo', () => {
  const t = R.timeline([S(3, [100, 5]), S(1, [90, 5]), S(2, [85, 5]), S(4, [100, 8])]);
  assert.deepEqual(t.map(e => [e.date, e.kind, e.value, e.gain]), [
    [d(1), 'e1rm', 105, null], [d(1), 'kg', 90, null],
    [d(3), 'e1rm', 116.7, 11.7], [d(3), 'kg', 100, 10],
    [d(4), 'e1rm', 126.7, 10],
  ]);
});
test('línea de tiempo: ignora calentamientos y sesiones sin carga', () => {
  assert.deepEqual(R.timeline([S(1, [200, 5, 'warmup']), S(2, [0, 10])]), []);
  assert.deepEqual(R.timeline([]), []);
});
