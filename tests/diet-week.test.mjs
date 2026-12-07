// Tests de C70 (diet-week.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../diet-week.js');
const today = '2026-12-10';   // jueves; la semana empieza el lunes 7

test('semana vacía', () => {
  assert.deepEqual(W.summary({}, today, -0.5), { from: '2026-12-07', marked: 0, ok: 0, extra: 0, kg: null });
});

test('solo días cumplidos: lo que marca la dieta', () => {
  const log = { '2026-12-07': { ok: true }, '2026-12-08': { ok: true }, '2026-12-06': { ok: true } };  // el domingo 6 no cuenta
  const r = W.summary(log, today, -0.7);
  assert.equal(r.marked, 2); assert.equal(r.ok, 2); assert.equal(r.kg, -0.2);
});

test('días ✗ con y sin calorías extra', () => {
  const log = { '2026-12-07': { ok: true }, '2026-12-08': { ok: false, extra: 770 }, '2026-12-09': { ok: false } };
  const r = W.summary(log, today, -0.7);
  assert.equal(r.marked, 3); assert.equal(r.ok, 1); assert.equal(r.extra, 770);
  assert.equal(r.kg, -0.2);                       // −0,3 por la dieta + 0,1 por las 770 kcal
  assert.equal(W.summary(log, today, null).kg, null);   // sin gasto calculado no hay previsión
});
