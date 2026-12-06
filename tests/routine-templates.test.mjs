// Tests de las rutinas de ejemplo (C34). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../routine-templates.js');
const C = require('../exercise-catalog.js');

test('hay 6 plantillas con nombre, días y explicación', () => {
  assert.equal(T.TEMPLATES.length, 6);
  for (const t of T.TEMPLATES) { assert.ok(t.name && t.who && t.days >= 2 && t.days <= 6); assert.ok(t.routines.length >= 2); }
});
test('todos los ejercicios existen en el catálogo y no son cardio', () => {
  for (const t of T.TEMPLATES) for (const r of t.routines) for (const [id] of r.exercises) {
    const ex = C.exercises.find(c => c.id === id);
    assert.ok(ex, `${t.id}: ${id} no está en el catálogo`);
    assert.notEqual(ex.muscle, 'Cardio');
  }
});
test('series, repeticiones y descansos razonables (descanso en segundos)', () => {
  for (const t of T.TEMPLATES) for (const r of t.routines) {
    assert.ok(r.exercises.length >= 4 && r.exercises.length <= 7, r.name);
    for (const [id, sets, reps, rest] of r.exercises) {
      assert.ok(sets >= 2 && sets <= 5, `${id} series`);
      assert.ok(reps >= 5 && reps <= 20, `${id} reps`);
      assert.ok(rest >= 30 && rest <= 180 && rest % 15 === 0, `${id} descanso`);
    }
  }
});
test('músculos de una plantilla y conversión a rutina', () => {
  const t = T.TEMPLATES.find(x => x.id === 'mancuernas-casa');
  const m = T.muscles(t, C.exercises);
  assert.ok(m.primary.includes('Piernas') && m.primary.includes('Pecho'));
  assert.ok(!m.secondary.some(x => m.primary.includes(x)));
  let n = 0;
  const r = T.toRoutine(t.routines[0], cid => 'own-' + cid, () => 'r' + n++, 3);
  assert.equal(r.order, 3);
  assert.equal(r.exercises[0].exId, 'own-sentadilla-goblet');
  assert.deepEqual(r.exercises[0].sets, [{ type: 'normal', kg: null, reps: 12 }, { type: 'normal', kg: null, reps: 12 }, { type: 'normal', kg: null, reps: 12 }]);
  assert.equal(r.exercises[0].rest, 90);
});
