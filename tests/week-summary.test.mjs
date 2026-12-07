// Tests de C53 (week-summary.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../week-summary.js');

test('show: solo los lunes y si no se cerró este lunes', () => {
  assert.equal(W.show('2026-12-07', null), true);           // lunes
  assert.equal(W.show('2026-12-07', '2026-12-07'), false);
  assert.equal(W.show('2026-12-07', '2026-11-30'), true);
  assert.equal(W.show('2026-12-08', null), false);          // martes
});

test('build: pasos, entrenos, peso y mejor marca de la semana anterior', () => {
  const log = { '2026-11-30': 12000, '2026-12-02': 6000, '2026-12-06': 10000, '2026-12-07': 99999, '2026-11-29': 88888 };
  const set = (kg, reps, type = 'normal') => ({ kg, reps, type });
  const workouts = [
    { date: '2026-11-20', exercises: [{ exId: 'banca', sets: [set(80, 5)] }, { exId: 'sentadilla', sets: [set(100, 5)] }] },
    { date: '2026-12-01', exercises: [{ exId: 'banca', sets: [set(82.5, 5), set(200, 1, 'warmup')] }, { exId: 'sentadilla', sets: [set(110, 5)] }] },
    { date: '2026-12-07', exercises: [{ exId: 'banca', sets: [set(150, 5)] }] },
  ];
  const weights = [{ date: '2026-11-25', trend: 80.4 }, { date: '2026-11-29', trend: 80.2 }, { date: '2026-12-05', trend: 79.9 }];
  const r = W.build({ log, goal: 10000, today: '2026-12-07', workouts, weights });
  assert.equal(r.from, '2026-11-30'); assert.equal(r.to, '2026-12-06');
  assert.deepEqual(r.steps, { total: 28000, avg: 9333, days: 3, goalDays: 2 });
  assert.equal(r.workouts, 1);
  assert.equal(r.weight, -0.3);
  assert.equal(r.best.exId, 'sentadilla');                 // +11,7 de 1RM estimado frente a +2,9 de banca
  assert.equal(r.best.kg, 110);
});

test('build: sin pesos antes de la semana no hay cambio de peso ni marca sin historia', () => {
  const r = W.build({ log: {}, goal: 10000, today: '2026-12-09', workouts: [{ date: '2026-12-02', exercises: [{ exId: 'x', sets: [{ kg: 50, reps: 5 }] }] }], weights: [{ date: '2026-12-03', trend: 70 }] });
  assert.equal(r.from, '2026-11-30');
  assert.equal(r.weight, null);
  assert.equal(r.best, null);                              // primera vez: no es «marca»
  assert.equal(r.steps.avg, 0);
});
