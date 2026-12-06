// Tests del aviso de estancamiento (C33). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const P = createRequire(import.meta.url)('../plateau.js');
const run = kgs => kgs.map((kg, i) => ({ date: Date.UTC(2026, 0, i + 1), sets: [{ type: 'normal', kg, reps: 5 }, { type: 'warmup', kg: 500, reps: 5 }] }));

test('con menos de 6 sesiones no opina', () => {
  assert.equal(P.analyze(run([100, 100, 100, 100, 100])).stalled, false);
});
test('4 sesiones sin superar el mejor de antes = estancado', () => {
  const r = P.analyze(run([90, 100, 100, 98, 100, 99]));
  assert.equal(r.stalled, true);
  assert.equal(r.kind, 'flat');
});
test('baja más de un 5 % = estancado a la baja', () => {
  assert.equal(P.analyze(run([100, 100, 90, 90, 90, 90])).kind, 'down');
});
test('si mejora en las últimas 4, no está estancado', () => {
  assert.equal(P.analyze(run([90, 95, 100, 100, 100, 102])).stalled, false);
});
test('cardio y calentamientos excluidos', () => {
  assert.equal(P.analyze(run([100, 100, 100, 100, 100, 100]), { cardio: true }).stalled, false);
  assert.equal(P.analyze(run([100, 100, 100, 100, 100, 100])).best.toFixed(1), '116.7');
});
test('oculto por el usuario hasta batir su mejor marca', () => {
  const r = P.analyze(run([90, 100, 100, 98, 100, 99]));
  assert.equal(P.visible(r, null), true);
  assert.equal(P.visible(r, r.best), false);
  assert.equal(P.visible(r, r.best - 1), true);
});
