// Tests de csv.js (C71): celdas protegidas y CSV del registro de dieta. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Csv = createRequire(import.meta.url)('../csv.js');

test('cell: comillas, saltos de línea y fórmulas', () => {
  assert.equal(Csv.cell('Press "banca"'), '"Press ""banca"""');
  assert.equal(Csv.cell('a\nb'), '"a b"');
  assert.equal(Csv.cell('=SUMA(A1)'), `"'=SUMA(A1)"`);
  assert.equal(Csv.cell(-5), '"-5"');
  assert.equal(Csv.cell(null), '""');
});

test('dietRows: un día por fila, ordenados, con kcal extra solo si no se cumplió', () => {
  const rows = Csv.dietRows({ '2026-12-08': { ok: false, extra: 650.4, kcal: 2100 }, '2026-12-07': { ok: true, extra: 0, kcal: 2100 }, x: { ok: true } });
  assert.deepEqual(rows, [['Fecha', 'Cumplida', 'Kcal extra', 'Kcal de la dieta'], ['2026-12-07', 'sí', 0, 2100], ['2026-12-08', 'no', 650, 2100]]);
  assert.equal(Csv.dietRows({ '2026-12-07': { ok: true } })[1][3], '');
  assert.ok(Csv.make([['a', 'b']]).startsWith('﻿"a";"b"'));
});
