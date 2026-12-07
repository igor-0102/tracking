// Tests de C74 (deload.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const D = createRequire(import.meta.url)('../deload.js');
const today = '2026-12-07';

test('sale con 6 semanas y 3 estancados; no con menos', () => {
  assert.equal(D.show({ weeks: 6, stalled: 3, today }), true);
  assert.equal(D.show({ weeks: 5, stalled: 5, today }), false);
  assert.equal(D.show({ weeks: 9, stalled: 2, today }), false);
});

test('«Ahora no» lo esconde 21 días; respeta el interruptor de avisos', () => {
  const until = D.hideUntil(today);
  assert.equal(until, '2026-12-28');
  assert.equal(D.show({ weeks: 7, stalled: 3, today, hideUntil: until }), false);
  assert.equal(D.show({ weeks: 7, stalled: 3, today: '2026-12-28', hideUntil: until }), true);
  assert.equal(D.show({ weeks: 7, stalled: 3, today, enabled: false }), false);
  assert.match(D.text(7, 3), /7 semanas seguidas y 3 ejercicios/);
});
