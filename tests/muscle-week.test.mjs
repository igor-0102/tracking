// Tests de C73 (muscle-week.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../muscle-week.js');
const DAY = 86400000, ws = Date.UTC(2026, 11, 7);   // lunes
const muscleOf = id => ({ press: 'Pecho', sentadilla: 'Pierna' }[id] || 'Otro');
const sets = (n, warm = 0) => [...Array(warm).fill({ type: 'warmup', kg: 20, reps: 10 }), ...Array(n).fill({ kg: 60, reps: 8 })];

test('semana de lunes a hoy, calentamientos fuera', () => {
  const ws2 = [{ start: ws + 2 * DAY, exercises: [{ exId: 'press', sets: sets(4, 2) }] }, { start: ws + 3600000, exercises: [{ exId: 'sentadilla', sets: sets(5) }] }];
  assert.deepEqual(M.split(ws2, ws, muscleOf).cur, { Pecho: 4, Pierna: 5 });
});

test('el domingo anterior va a la media de las 4 semanas; más antiguo no cuenta', () => {
  const list = [{ start: ws - 3600000, exercises: [{ exId: 'press', sets: sets(8) }] }, { start: ws - 40 * DAY, exercises: [{ exId: 'press', sets: sets(50) }] }];
  const r = M.split(list, ws, muscleOf);
  assert.deepEqual(r.cur, {}); assert.deepEqual(r.avg, { Pecho: 2 });
  assert.deepEqual(M.split([], ws, muscleOf), { cur: {}, avg: {} });
});
