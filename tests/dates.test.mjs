// Tests de las fechas compartidas (dates.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const D = createRequire(import.meta.url)('../dates.js');

test('addDays cruza meses, años y el cambio de hora', () => {
  assert.equal(D.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(D.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(D.addDays('2026-03-28', 2), '2026-03-30');      // cambio de hora en España
  assert.equal(D.addDays('2026-10-24', 2), '2026-10-26');
});

test('dow y monday: semana de lunes a domingo', () => {
  assert.equal(D.dow('2026-12-07'), 0);                       // lunes
  assert.equal(D.dow('2026-12-13'), 6);                       // domingo
  assert.equal(D.monday('2026-12-13'), '2026-12-07');
  assert.equal(D.monday('2027-01-01'), '2026-12-28');
  assert.equal(D.iso(new Date(2026, 0, 5)), '2026-01-05');
});
