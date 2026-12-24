import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../workout-routine.js');

// Rutinas y entrenos inventados.
const DAY = 86400000, NOW = Date.UTC(2026, 9, 20);
const ex = (exId, o = {}) => ({ exId, notes: 'x', sets: [{ type: 'warmup', kg: 20, reps: 10 }, { type: 'normal', kg: 60, reps: 8 }], ...o });
const w = (title, ids, o = {}) => ({ id: title, title, routineId: null, start: NOW - DAY, source: 'hevy', exercises: ids.map(id => ex(id)), ...o });
const r = (name, ids, id = name) => ({ id, name, exercises: ids.map(exId => ({ exId, rest: 90, sets: [] })) });

test('find: por la suya, por el nombre (sin mirar tildes ni mayúsculas) o por los mismos ejercicios', () => {
  const list = [r('Empujón', ['a', 'b']), r('Pierna', ['c', 'd'])];
  assert.equal(R.find(w('  EMPUJON ', ['z']), list).id, 'Empujón');
  assert.equal(R.find(w('Tarde', ['d', 'c', 'd']), list).id, 'Pierna');
  assert.equal(R.find(w('Tarde', ['c']), list), null);
  assert.equal(R.find(w('Tarde', ['z'], { routineId: 'Pierna' }), list).id, 'Pierna', 'le cambiaste el nombre a la rutina');
  assert.equal(R.find(w('Tarde', []), [r('Vacía', [])]), null);
});

test('make: ejercicios y series del entreno, con sus superseries y sin las notas', () => {
  const run = { type: 'normal', kg: 0, reps: 0, km: 5, sec: 1500 };
  assert.deepEqual(R.make(w('Pierna', ['a'], { exercises: [ex('a', { sup: 's1' }), { exId: 'b', sets: [run] }] }), { id: 'r1', order: 3 }), {
    id: 'r1', name: 'Pierna', order: 3, exercises: [
      { exId: 'a', rest: null, sup: 's1', sets: [{ type: 'warmup', kg: 20, reps: 10 }, { type: 'normal', kg: 60, reps: 8 }] },
      { exId: 'b', rest: null, sets: [run] }] });
});

test('offer: el último de Hevy sin rutina; nunca una repetida ni la que ya dijiste que no', () => {
  const list = [w('Viejo', ['a', 'b'], { start: NOW - 20 * DAY }), w('Tarde', ['c', 'd'], { start: NOW - 3 * DAY }), w('Pierna', ['a', 'b']), w('Solo uno', ['a']), w('De aquí', ['e', 'f'], { source: undefined })];
  assert.equal(R.offer(list, [], { now: NOW }).title, 'Pierna');
  assert.equal(R.offer(list, [r('pierna', ['z'])], { now: NOW }).title, 'Tarde');
  assert.equal(R.offer(list, [], { now: NOW, hidden: ['pierna'] }).title, 'Tarde');
  assert.equal(R.offer(list, [r('A', ['a', 'b']), r('B', ['d', 'c'])], { now: NOW }), null);
});

test('sameName: los entrenos sueltos con ese nombre pasan a la rutina', () => {
  const list = [w('Pierna', ['a']), w('PIERNA', ['b'], { id: 'dos' }), w('Pierna', ['c'], { id: 'de otra', routineId: 'x' }), w('Pecho', ['d'])];
  assert.deepEqual(R.sameName(r('Pierna', []), list).map(x => x.id), ['Pierna', 'dos']);
});
