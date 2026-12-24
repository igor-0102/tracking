// Tests de C82 (backup-summary.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const B = createRequire(import.meta.url)('../backup-summary.js');
const dmy = iso => iso.split('-').reverse().join('/');

test('copia actual: cuenta todo', () => {
  const d = { app: 'tracking', version: 3, exported: '2026-11-12T10:00:00Z', entries: [{ date: '2026-01-01', kg: 80 }, { date: '2026-01-02', kg: 'x' }],
    workouts: [{}, {}], routines: [{}], diets: [{}, {}, {}], measures: [{}], settings: { stepsLog: { '2026-01-01': 5, '2026-01-02': 6 } }, activeWorkout: { id: 'a' } };
  const c = B.count(d);
  assert.deepEqual(c, { date: '2026-11-12', weights: 1, workouts: 2, routines: 1, diets: 3, steps: 2, measures: 1, active: true });
  assert.equal(B.text(c, dmy), 'Esta copia es del 12/11/2026 y tiene 1 peso, 2 entrenos, 1 rutina, 3 dietas, 2 días de pasos y 1 medida, además de un entreno en curso. Se suman a lo que ya tienes (no se borra nada).');
});

test('versión 1.x (solo pesos) y 2.x (sin pasos ni medidas)', () => {
  const v1 = B.count({ app: 'tracking', version: 1, entries: [{ date: '2019-03-04', kg: 91.5 }] });
  assert.equal(B.text(v1, dmy), 'Esta copia tiene 1 peso. Se suman a lo que ya tienes (no se borra nada).');
  const v2 = B.count({ app: 'tracking', version: 2, entries: [], workouts: [{}], routines: [{}] });
  assert.deepEqual([v2.weights, v2.workouts, v2.routines, v2.steps, v2.measures], [0, 1, 1, 0, 0]);
  assert.match(B.text(v2, dmy), /^Esta copia tiene 0 pesos, 1 entreno y 1 rutina\./);
  assert.equal(B.count(null).weights, 0);
});

test('huella: igual si no cambia nada y distinta con cualquier cambio', () => {
  const data = { app: 'tracking', exported: '', entries: [{ date: '2026-01-01', kg: 80 }] }, mark = B.fingerprint(JSON.stringify(data));
  assert.equal(B.fingerprint(JSON.stringify(data)), mark);
  assert.notEqual(B.fingerprint(JSON.stringify({ ...data, entries: [{ date: '2026-01-01', kg: 81 }] })), mark);
  assert.notEqual(B.fingerprint(''), B.fingerprint(' '));
  assert.match(mark, /^\d+-[0-9a-z]+$/);
});
