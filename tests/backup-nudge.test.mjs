// Tests de C80 (backup-nudge.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const B = createRequire(import.meta.url)('../backup-nudge.js');
const today = '2026-12-07';

test('sale con más de 30 días y datos suficientes', () => {
  assert.deepEqual(B.check({ lastBackup: '2026-11-03', weights: 25, workouts: 0, today }), { days: 34 });
  assert.equal(B.check({ lastBackup: '2026-11-10', weights: 25, workouts: 0, today }), null);       // 27 días
  assert.deepEqual(B.check({ lastBackup: null, weights: 0, workouts: 6, today }), { days: null });
});

test('con pocos datos no molesta', () => {
  assert.equal(B.check({ lastBackup: null, weights: 20, workouts: 5, today }), null);
});

test('la ✕ lo esconde 14 días', () => {
  const until = B.hideUntil(today);
  assert.equal(until, '2026-12-21');
  assert.equal(B.check({ lastBackup: null, hideUntil: until, weights: 50, workouts: 0, today }), null);
  assert.deepEqual(B.check({ lastBackup: null, hideUntil: until, weights: 50, workouts: 0, today: until }), { days: null });
});

test('texto con y sin copia automática', () => {
  assert.equal(B.text({ days: 34 }, false).head, 'Hace 34 días que no guardas una copia');
  assert.match(B.text({ days: null }, true).sub, /automática/);
});
