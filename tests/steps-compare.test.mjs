// Tests de C48 y C49 (steps-compare.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const C = createRequire(import.meta.url)('../steps-compare.js');

test('monday: el lunes de la semana (2026-12-07 es lunes)', () => {
  assert.equal(C.monday('2026-12-07'), '2026-12-07');
  assert.equal(C.monday('2026-12-13'), '2026-12-07');
  assert.equal(C.monday('2026-12-10'), '2026-12-07');
});

test('week: de lunes a hoy contra los mismos días de la semana pasada', () => {
  const log = { '2026-11-30': 8000, '2026-12-01': 10000, '2026-12-02': 9999, '2026-12-07': 9000, '2026-12-08': 13000 };
  const w = C.week(log, '2026-12-09');                    // miércoles
  assert.equal(w.cur, 22000);                             // L 9000 + M 13000 + X 0 (ya pasó)
  assert.equal(w.prev, 27999);                            // L 8000 + M 10000 + X 9999
  assert.equal(w.pct, 22);                                // % solo con días completos (L+M): 22000 contra 18000
  assert.equal(w.done, 2);
  assert.deepEqual([w.doneCur, w.donePrev], [22000, 18000]);   // las mismas cifras que da el %
  assert.equal(w.days.length, 7);
  assert.equal(w.days[2].cur, 0);                         // miércoles sin datos y ya llegado: 0
  assert.equal(w.days[3].cur, null);                      // jueves aún no ha llegado
  assert.equal(w.days[3].prev, 0);
});

test('week: sin pasos la semana pasada no hay porcentaje', () => {
  const w = C.week({ '2026-12-07': 5000, '2026-11-30': 9000 }, '2026-12-07');
  assert.equal(w.pct, null);                              // lunes: aún no hay días completos
  assert.equal(C.week({ '2026-12-08': 5000 }, '2026-12-09').pct, null);
  assert.equal(w.diff, -4000);
});

test('pace: media hasta la misma hora de los días con datos', () => {
  const h = v => Array.from({ length: 24 }, (_, i) => (i < 12 ? v : 0));
  const r = C.pace([h(100), h(200), Array(24).fill(0), null], 9, 2500);   // hasta las 9: 1000 y 2000
  assert.deepEqual(r, { usual: 1500, now: 2500, diff: 1000, days: 2 });
  assert.equal(C.pace([Array(24).fill(0)], 9, 100), null);
  assert.equal(C.pace([], 9, 100), null);
});
