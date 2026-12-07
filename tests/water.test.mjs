// Tests de C68 (water.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../water.js');

test('goal: 35 ml por kg en vasos de 250 ml; sin peso, 8', () => {
  assert.equal(W.goal(80), 11);       // 2800 ml → 11,2 vasos
  assert.equal(W.goal(60), 8);        // 2100 ml → 8,4
  assert.equal(W.goal(null), 8);
  assert.equal(W.goal(5), 8);         // peso imposible
});

test('add: suma y resta sin bajar de 0 ni guardar ceros', () => {
  let log = W.add({}, '2026-12-07', 1);
  log = W.add(log, '2026-12-07', 1);
  assert.deepEqual(log, { '2026-12-07': 2 });
  log = W.add(log, '2026-12-07', -5);
  assert.deepEqual(log, {});
  assert.equal(W.add({}, '2026-12-07', 99)['2026-12-07'], 30);
});

test('trim: solo los últimos 90 días', () => {
  const log = { '2026-12-07': 3, '2026-09-09': 4, '2026-09-08': 5, '2027-01-01': 2 };
  assert.deepEqual(W.trim(log, '2026-12-07'), { '2026-12-07': 3, '2026-09-09': 4 });
});

test('streak: días seguidos cumpliendo; hoy sin cumplir cuenta hasta ayer', () => {
  const log = { '2026-12-04': 8, '2026-12-05': 8, '2026-12-06': 9, '2026-12-07': 2 };
  assert.equal(W.streak(log, '2026-12-07', 8), 3);
  assert.equal(W.streak({ ...log, '2026-12-07': 8 }, '2026-12-07', 8), 4);
  assert.equal(W.streak({}, '2026-12-07', 8), 0);
  assert.equal(W.liters(6), '1,5 l');
});
