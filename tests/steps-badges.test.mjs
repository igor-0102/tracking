// Tests de C50 (steps-badges.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const B = createRequire(import.meta.url)('../steps-badges.js');
const days = (from, list) => { const log = {}; list.forEach((n, i) => { const d = new Date(`${from}T12:00:00`); d.setDate(d.getDate() + i); log[d.toISOString().slice(0, 10)] = n; }); return log; };
const byId = (r, id) => r.badges.find(b => b.id === id);

test('racha de 7 días: fecha del séptimo día seguido', () => {
  const r = B.list(days('2026-11-01', [...Array(7).fill(10000), 500, ...Array(3).fill(12000)]), 10000);
  assert.equal(byId(r, 'streak7').got, true);
  assert.equal(byId(r, 'streak7').date, '2026-11-07');
  assert.equal(byId(r, 'streak30').got, false);
  assert.equal(byId(r, 'streak30').left, 'Tu mejor racha: 7 días');
});

test('un hueco sin datos rompe la racha', () => {
  const log = { ...days('2026-11-01', Array(4).fill(10000)), ...days('2026-11-06', Array(4).fill(10000)) };
  assert.equal(byId(B.list(log, 10000), 'streak7').got, false);
});

test('días, semana, total y mejor mes', () => {
  const log = days('2026-11-30', [21000, 20000, 20000, 20000, 20000, 1000, 1000, 31000]);  // lunes 30-11
  const r = B.list(log, 10000);
  assert.equal(byId(r, 'day20k').date, '2026-11-30');
  assert.equal(byId(r, 'day30k').date, '2026-12-07');
  assert.equal(byId(r, 'week100k').date, '2026-12-04');                // 21+20+20+20+20 = 101k el viernes
  assert.equal(byId(r, 'total1m').got, false);
  assert.equal(byId(r, 'total1m').left, 'Faltan 866.000');
  assert.deepEqual(r.bestMonth, { month: '2026-12', count: 113000 });
});

test('fresh: solo los conseguidos que no estaban vistos', () => {
  const r = B.list(days('2026-11-01', [25000]), 10000);
  assert.deepEqual(B.fresh(r.badges, []).map(b => b.id), ['day20k']);
  assert.deepEqual(B.fresh(r.badges, ['day20k']), []);
  assert.equal(B.list({}, 10000).bestMonth, null);
});

test('C63 · bestStreak: mejor racha con huecos, hasta hoy y sin datos', () => {
  assert.equal(B.bestStreak({}, 10000), 0);
  assert.equal(B.bestStreak(days('2026-12-01', [12000, 12000, 12000, 500, 12000]), 10000), 3);           // con un hueco
  assert.equal(B.bestStreak(days('2026-12-01', [12000, 500, 12000, 12000, 12000, 12000]), 10000), 4);    // acaba hoy
  const gap = days('2026-12-01', [12000, 12000]); gap['2026-12-05'] = 12000;                              // día sin datos
  assert.equal(B.bestStreak(gap, 10000), 2);
});
