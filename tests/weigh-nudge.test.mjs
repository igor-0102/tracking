// Tests del aviso «Hoy aún no te has pesado» (weigh-nudge.js, C45). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../weigh-nudge.js');
const at = (h, m) => new Date(2026, 11, 6, h, m);

test('show: solo con recordatorio activo, sin peso hoy y pasada la hora', () => {
  const r = { on: true, time: '08:30' };
  assert.equal(W.show(r, '2026-12-05', '2026-12-06', at(9, 0)), true);
  assert.equal(W.show(r, '2026-12-05', '2026-12-06', at(8, 29)), false);      // antes de la hora: no
  assert.equal(W.show(r, '2026-12-05', '2026-12-06', at(8, 30)), true);
  assert.equal(W.show(r, '2026-12-06', '2026-12-06', at(20, 0)), false);      // ya pesado hoy
  assert.equal(W.show({ on: false, time: '08:30' }, null, '2026-12-06', at(20, 0)), false);
  assert.equal(W.show(null, null, '2026-12-06', at(20, 0)), false);
  assert.equal(W.show({ on: true }, null, '2026-12-06', at(0, 0)), true);      // sin hora: siempre
});

test('minutes: lee HH:MM', () => {
  assert.equal(W.minutes('07:05'), 425); assert.equal(W.minutes('x'), null);
});
