// Tests de C78 (weight-badges.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const B = createRequire(import.meta.url)('../weight-badges.js');
const IsoDate = createRequire(import.meta.url)('../dates.js');
const daily = (from, kgs) => kgs.map((kg, i) => ({ date: IsoDate.addDays(from, i), kg }));
const byId = (l, id) => l.find(b => b.id === id);

test('bajando: primer kilo, 5 kg, mitad y objetivo', () => {
  const list = daily('2026-01-01', Array.from({ length: 120 }, (_, i) => 90 - i * 0.1));   // de 90 a 78,1
  const b = B.list(list, 80);
  assert.equal(byId(b, 'kg1').got, true);
  assert.equal(byId(b, 'kg5').got, true);
  assert.equal(byId(b, 'half').got, true);
  assert.equal(byId(b, 'goal').got, true);
  assert.equal(byId(b, 'kg10'), undefined);           // 10 kg es todo el camino: ya es «Objetivo»
  assert.equal(byId(b, 'days30').got, true);
  assert.equal(byId(b, 'n100').got, true);
  assert.ok(byId(b, 'kg1').date < byId(b, 'kg5').date);
});

test('subiendo de peso funciona igual', () => {
  const list = daily('2026-01-01', Array.from({ length: 40 }, (_, i) => 60 + i * 0.05));    // de 60 a 61,95
  const b = B.list(list, 70);
  assert.equal(byId(b, 'kg1').got, true);
  assert.equal(byId(b, 'kg5').got, false);
  assert.match(byId(b, 'kg5').left, /^Te faltan 3,/);
  assert.match(byId(b, 'kg1').desc, /^Sube/);
});

test('un día suelto no da el kilo (media de 7 días); sin objetivo solo constancia', () => {
  const list = daily('2026-01-01', [80, 80, 80, 80, 80, 80, 78.5]);
  assert.equal(byId(B.list(list, 70), 'kg1').got, false);
  const none = B.list(list, null);
  assert.deepEqual(none.map(x => x.id), ['days30', 'n100']);
  assert.equal(byId(none, 'n100').left, 'Llevas 7');
  assert.deepEqual(B.list([], 70), []);
  assert.deepEqual(B.latest([{ got: true, date: '2026-01-02', id: 'a' }, { got: false, id: 'b' }, { got: true, date: '2026-03-01', id: 'c' }]).map(x => x.id), ['c', 'a']);
});
