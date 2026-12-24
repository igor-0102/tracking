import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { routineWorkouts, daysBetween, daysAgoText, next, exerciseInWorkout } = require('../routine-history.js');
const at = (d, h = 18) => new Date(2026, 10, d, h).getTime();

test('encuentra los entrenos de la rutina por id o por nombre, del más reciente al más antiguo', () => {
  const routine = { id: 'r1', name: 'Pata' };
  const workouts = [
    { id: 'a', title: 'Pecho', start: at(20) },
    { id: 'b', title: 'Otra cosa', routineId: 'r1', start: at(10) },
    { id: 'c', title: '  PATA ', start: at(25) },
    { id: 'd', title: 'Pata', routineId: 'r2', start: at(5) },
  ];
  assert.deepEqual(routineWorkouts(routine, workouts).map(w => w.id), ['c', 'b', 'd']);
  assert.deepEqual(routineWorkouts({ id: 'x', name: 'Nunca' }, workouts), []);
  assert.deepEqual(routineWorkouts(null, workouts), []);
});

test('dice cuánto hace en palabras', () => {
  const now = at(30, 9);
  assert.equal(daysAgoText(at(30, 7), now), 'hoy');
  assert.equal(daysAgoText(at(29, 23), now), 'ayer');
  assert.equal(daysAgoText(at(27), now), 'hace 3 días');
  assert.equal(daysAgoText(at(9), now), 'hace 3 semanas');
  assert.equal(daysAgoText(new Date(2026, 6, 1).getTime(), now), 'hace 5 meses');
  assert.equal(daysAgoText(new Date(2025, 0, 1).getTime(), now), 'hace más de un año');
});

test('devuelve las series de un ejercicio en un entreno', () => {
  const w = { exercises: [{ exId: 'e1', sets: [{ kg: 50, reps: 8 }] }] };
  assert.equal(exerciseInWorkout(w, 'e1').sets.length, 1);
  assert.equal(exerciseInWorkout(w, 'e2'), null);
  assert.equal(exerciseInWorkout(null, 'e1'), null);
});

test('cuenta días de calendario, no de 24 horas', () => {
  assert.equal(daysBetween(at(29, 23), at(30, 7)), 1);
  assert.equal(daysBetween(at(30, 1), at(30, 23)), 0);
  assert.equal(daysBetween(new Date(2026, 9, 24, 12).getTime(), new Date(2026, 9, 26, 12).getTime()), 2, 'aunque en medio cambie la hora');
});

test('la rutina que toca es la que haces y lleva más tiempo sin hacerse', () => {
  const push = { id: 'e', name: 'Empuje' }, pull = { id: 't', name: 'Tirón' }, legs = { id: 'p', name: 'Pierna' }, old = { id: 'v', name: 'Vieja' };
  const done = (routineId, start) => ({ routineId, title: 'x', start }), now = at(30, 9);
  const workouts = [done('e', at(28)), done('t', at(22)), done('p', at(25)), done('v', new Date(2026, 5, 1).getTime())];
  assert.equal(next([old, push, pull, legs], workouts, now), pull, 'la que dejaste hace meses no cuenta');
  assert.equal(next([old, push], [], now), old, 'sin nada reciente, la primera de la lista');
  assert.equal(next([], workouts, now), null);
});
