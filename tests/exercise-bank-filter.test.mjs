// Tests de los filtros del banco de fotos (exercise-bank-filter.js, C42). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const F = createRequire(import.meta.url)('../exercise-bank-filter.js');
const items = [
  { id: 'b', name: 'Barbell Curl', equipment: 'Barra', muscle: 'Bíceps' },
  { id: 'z', name: 'EZ Curl', equipment: 'Barra Z', muscle: 'Bíceps' },
  { id: 'd', name: 'Dumbbell Curl', equipment: 'Mancuernas', muscle: 'Bíceps' },
  { id: 'p', name: 'Bench Press', equipment: 'Barra', muscle: 'Pecho' },
];

test('filter: material y grupo, combinables', () => {
  assert.deepEqual(F.filter(items, { equip: 'Barra' }), ['b', 'p', 'z']);     // sin texto: por nombre; Barra incluye Barra Z
  assert.deepEqual(F.filter(items, { equip: 'Barra', muscle: 'Bíceps' }), ['b', 'z']);
  assert.deepEqual(F.filter(items, { muscle: 'Pecho' }), ['p']);
  assert.deepEqual(F.filter(items, {}), ['b', 'p', 'd', 'z']);
});

test('filter: respeta el orden del texto y el límite', () => {
  assert.deepEqual(F.filter(items, { ids: ['d', 'z', 'nada', 'b'], equip: 'Barra' }), ['z', 'b']);
  assert.deepEqual(F.filter(items, { ids: [] }), []);
  assert.equal(F.filter(items, {}, 2).length, 2);
});

test('startMuscle: solo grupos válidos', () => {
  assert.equal(F.startMuscle('Pecho'), 'Pecho');
  assert.equal(F.startMuscle('Otro'), '');
  assert.equal(F.startMuscle(undefined), '');
});
