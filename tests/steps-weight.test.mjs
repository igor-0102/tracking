// Tests de C54 (steps-weight.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const SW = createRequire(import.meta.url)('../steps-weight.js');
const add = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

test('weeks: 13 semanas de lunes a domingo con media de pasos y peso', () => {
  const rows = SW.weeks({ '2026-12-07': 8000, '2026-12-08': 10000, '2026-11-30': 5000 }, [{ date: '2026-12-01', kg: 80 }, { date: '2026-12-03', kg: 79 }, { date: '2026-12-08', kg: 79.2 }], '2026-12-09');
  assert.equal(rows.length, 13);
  assert.equal(rows[12].from, '2026-12-07');
  assert.equal(rows[12].steps, 9000);
  assert.equal(rows[11].kg, 79.5);
  assert.equal(rows[12].change, -0.3);
  assert.equal(rows[10].steps, null);
  assert.equal(rows[11].change, null);                     // la semana anterior no tiene peso
});

test('insight: hace falta 8 semanas con datos; media de cambio en semanas activas y en las demás', () => {
  const log = {}, weights = [];
  let kg = 90;
  for (let w = 0; w < 13; w++) {
    const mon = add('2026-09-14', 7 * w), active = w % 2 === 0;
    for (let d = 0; d < 7; d++) log[add(mon, d)] = active ? 11000 : 6000;
    kg += active ? -0.4 : 0.2;
    weights.push({ date: add(mon, 3), kg: Math.round(kg * 10) / 10 });
  }
  const rows = SW.weeks(log, weights, '2026-12-09');
  const r = SW.insight(rows);
  assert.equal(r.weeks, 12);
  assert.equal(r.hi, -0.4);
  assert.equal(r.lo, 0.2);
  assert.equal(SW.insight(rows.slice(0, 8)), null);
});
