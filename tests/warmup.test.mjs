// Tests de las series de calentamiento (C31). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const W = require('../warmup.js');
const G = require('../gymcalc.js');

test('con barra: barra sola, 40 %, 60 % y 80 % redondeados a discos de 2,5 kg', () => {
  assert.deepEqual(W.plan({ work: 100, barbell: true, bar: 20 }), [
    { kg: 20, reps: 10 }, { kg: 40, reps: 8 }, { kg: 60, reps: 5 }, { kg: 80, reps: 3 }]);
  assert.deepEqual(W.plan({ work: 72.5, barbell: true, bar: 20 }), [
    { kg: 20, reps: 10 }, { kg: 30, reps: 8 }, { kg: 45, reps: 5 }, { kg: 60, reps: 3 }]);
});
test('con barra: sin pesos repetidos y nada por debajo de la barra', () => {
  assert.deepEqual(W.plan({ work: 30, barbell: true, bar: 20 }), [{ kg: 20, reps: 10 }, { kg: 25, reps: 3 }]);
});
test('con barra: sin series si el peso de trabajo es igual o menor que la barra', () => {
  assert.deepEqual(W.plan({ work: 20, barbell: true, bar: 20 }), []);
  assert.deepEqual(W.plan({ work: 15, barbell: true, bar: 20 }), []);
  assert.deepEqual(W.plan({ work: 0, barbell: true }), []);
  assert.deepEqual(W.plan({ work: null, barbell: false }), []);
});
test('en libras: barra de 45 lb y discos de 5 lb por lado', () => {
  assert.deepEqual(W.plan({ work: 225, barbell: true, bar: 45, step: 10 }), [
    { kg: 45, reps: 10 }, { kg: 95, reps: 8 }, { kg: 135, reps: 5 }, { kg: 185, reps: 3 }]);
});
test('sin barra (mancuernas, máquinas): 50 % × 8 y 75 % × 4 redondeado a 1', () => {
  assert.deepEqual(W.plan({ work: 30, barbell: false }), [{ kg: 15, reps: 8 }, { kg: 23, reps: 4 }]);
  assert.deepEqual(W.plan({ work: 2, barbell: false }), [{ kg: 1, reps: 8 }]);
  assert.deepEqual(W.plan({ work: 60, barbell: true, bar: 0 }), [{ kg: 30, reps: 8 }, { kg: 45, reps: 4 }]);
});
test('qué ejercicios van con barra', () => {
  assert.equal(W.isBarbell('Barra', 'Sentadilla'), true);
  assert.equal(W.isBarbell('Multipower', 'Press'), true);
  assert.equal(W.isBarbell('Mancuernas', 'Press con barra'), false);
  assert.equal(W.isBarbell(null, 'Remo con barra'), true);
  assert.equal(W.isBarbell('', 'Curl con mancuernas'), false);
});
test('las series nuevas van antes de la primera serie de trabajo', () => {
  assert.equal(W.insertIndex([{ type: 'warmup' }, { type: 'normal' }]), 1);
  assert.equal(W.insertIndex([{ type: 'normal' }]), 0);
  assert.equal(W.insertIndex([]), 0);
});
test('los calentamientos no cuentan para la progresión ni las series por músculo', () => {
  const sets = [...W.plan({ work: 100, barbell: true }).map(s => ({ ...s, type: 'warmup' })), { type: 'normal', kg: 100, reps: 5 }];
  assert.deepEqual(G.suggestProgression(sets)[0], { kg: 100, reps: 6 });
  assert.deepEqual(G.setsByMuscle([{ muscle: 'Pecho', sets }]), { Pecho: 1 });
});
