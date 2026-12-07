// Tests del calendario de pasos (steps-calendar.js, C39). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const SC = createRequire(import.meta.url)('../steps-calendar.js');

test('tone: 4 tonos según el % del objetivo y 0 sin datos', () => {
  assert.equal(SC.tone(0, 10000), 0);
  assert.equal(SC.tone(4999, 10000), 1);
  assert.equal(SC.tone(5000, 10000), 2);
  assert.equal(SC.tone(7499, 10000), 2);
  assert.equal(SC.tone(7500, 10000), 3);
  assert.equal(SC.tone(9999, 10000), 3);
  assert.equal(SC.tone(10000, 10000), 4);
  assert.equal(SC.tone(6000, null), 2);                 // sin objetivo: 10.000
  assert.equal(SC.TONES.length, 5);
});

test('month: huecos, días, tonos y recuento del mes', () => {
  const log = { '2026-12-01': 12000, '2026-12-02': 3000, '2026-11-30': 9000, '2026-12-06': 8000 };
  const m = SC.month(log, 2026, 11, 10000, '2026-12-06');
  assert.equal(m.offset, 1);                            // 1 de diciembre de 2026 es martes
  assert.equal(m.dayCount, 31);
  assert.deepEqual(m.days[0], { day: 1, date: '2026-12-01', count: 12000, tone: 4, today: false });
  assert.equal(m.days[5].today, true);
  assert.equal(m.days[9].tone, 0);
  assert.deepEqual(m.sum, { days: 3, goalDays: 1, total: 23000, avg: 7667 });
});

test('year y years: recuentos por año y meses, y años con pasos', () => {
  const log = { '2024-03-02': 11000, '2026-01-10': 5000, '2026-01-11': 15000, '2026-05-01': 0 };
  const y = SC.year(log, 2026, 10000);
  assert.deepEqual(y.sum, { days: 2, goalDays: 1, total: 20000, avg: 10000 });
  assert.equal(y.months[0].days, 2);
  assert.equal(y.months[4].days, 0);
  assert.deepEqual(SC.years(log, 2026), [2024, 2026]);
  assert.deepEqual(SC.years({}, 2026), [2026]);
});
