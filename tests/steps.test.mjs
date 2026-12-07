// Tests de los pasos y el velocímetro (steps.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const St = createRequire(import.meta.url)('../steps.js');

test('gauge: la aguja va de −120° a +120° y se para al cumplir el objetivo', () => {
  assert.deepEqual(St.gauge(0, 10000), { count: 0, goal: 10000, frac: 0, pct: 0, angle: -120, done: false });
  assert.equal(St.gauge(5000, 10000).angle, 0);
  const over = St.gauge(15000, 10000);
  assert.equal(over.angle, 120); assert.equal(over.pct, 150); assert.equal(over.done, true);
  assert.equal(St.gauge(3000, null).goal, 10000);       // sin objetivo: 10.000
  assert.equal(St.gauge(3000, 200).goal, 10000);        // objetivo absurdo: 10.000
  assert.equal(St.gauge(-5, 8000).count, 0);
});

test('arcPath y polar: arco SVG correcto', () => {
  assert.deepEqual(St.polar(100, 100, 50, 0), [100, 50]);
  assert.deepEqual(St.polar(100, 100, 50, 90), [150, 100]);
  assert.equal(St.arcPath(100, 100, 50, -90, 90), 'M50 100A50 50 0 0 1 150 100');
  assert.match(St.arcPath(100, 100, 50, -120, 120), / 0 1 1 /);   // más de media vuelta
  assert.equal(St.arcPath(100, 100, 50, 10, 10), '');
});

test('lastDays, racha y resumen', () => {
  const log = { '2026-03-01': 12000, '2026-03-02': 11000, '2026-03-03': 4000, '2026-03-04': 10500, '2026-03-05': 10000, '2026-03-06': 2000 };
  const days = St.lastDays(log, '2026-03-06', 3);
  assert.deepEqual(days, [{ date: '2026-03-04', count: 10500 }, { date: '2026-03-05', count: 10000 }, { date: '2026-03-06', count: 2000 }]);
  assert.equal(St.streak(log, '2026-03-06', 10000), 2);   // hoy aún no: cuenta ayer y anteayer
  assert.equal(St.streak(log, '2026-03-05', 10000), 2);
  assert.equal(St.streak({}, '2026-03-05', 10000), 0);
  const s = St.stats(log, '2026-03-06', 10000);
  assert.equal(s.avg7, Math.round((12000 + 11000 + 4000 + 10500 + 10000) / 5));
  assert.deepEqual(s.best, { date: '2026-03-01', count: 12000 });
  assert.equal(s.goalDays30, 4);
  assert.equal(s.days, 6);
  assert.equal(St.stats(null, '2026-03-06').avg30, 0);
  assert.equal(St.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(St.fmt(7342), '7.342'); assert.equal(St.fmt(1234567), '1.234.567'); assert.equal(St.fmt(950), '950'); assert.equal(St.fmt(null), '0');
});

test('walk (C40): km y kcal aproximados', () => {
  assert.deepEqual(St.walk(10000), { km: 7.5, kcal: 400, stride: 0.75 });            // sin datos: 0,75 m y 70 kg
  const h = St.walk(10000, { cm: 180, sex: 'h', kg: 84 });
  assert.equal(h.stride, 0.75); assert.equal(h.km, 7.47); assert.equal(h.kcal, 480);
  assert.equal(St.walk(10000, { cm: 160, sex: 'm', kg: 70 }).km, 6.61);
  assert.equal(St.walk(-3).kcal, 0);
  assert.equal(St.walk(5000, { cm: 20, kg: 3 }).stride, 0.75);                      // datos absurdos: valores por defecto
  assert.equal(St.fmtKm(5.12), '5,1'); assert.equal(St.fmtKm(0), '0,0');
});

test('C62 · stats: cuántos días entran en las medias', () => {
  const today = '2026-12-07';
  const none = St.stats({}, today, 10000);
  assert.equal(none.avg7, 0); assert.equal(none.avg7Days, 0); assert.equal(none.avg30Days, 0);
  const two = St.stats({ '2026-12-06': 4000, '2026-12-05': 6000, '2026-12-07': 99999 }, today, 10000);
  assert.equal(two.avg7, 5000); assert.equal(two.avg7Days, 2);      // hoy no cuenta
  const week = {};
  for (let i = 1; i <= 7; i++) week[St.addDays(today, -i)] = 7000;
  const w = St.stats(week, today, 10000);
  assert.equal(w.avg7Days, 7); assert.equal(w.avg30Days, 7); assert.equal(w.avg7, 7000);
  const zeros = St.stats({ '2026-12-06': 0, '2026-12-05': 8000 }, today, 10000);
  assert.equal(zeros.avg7Days, 1); assert.equal(zeros.avg7, 8000);     // los días con 0 no cuentan
});

test('C62 · avgNote: el texto avisa si la media es de menos días', () => {
  assert.equal(St.avgNote(7, 7), 'sin contar hoy');
  assert.equal(St.avgNote(4, 7), 'sin contar hoy · de 4 días con datos');
  assert.equal(St.avgNote(1, 30), 'sin contar hoy · de 1 día con datos');
  assert.equal(St.avgNote(0, 7), 'sin contar hoy · aún sin datos');
});
