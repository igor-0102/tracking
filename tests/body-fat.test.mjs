// Tests de C76–C77 (body-fat.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const B = createRequire(import.meta.url)('../body-fat.js');

test('hombre y mujer (Marina de EE. UU.)', () => {
  const h = B.navy({ sex: 'h', cm: 180, waist: 85, neck: 38 });
  assert.ok(h > 14 && h < 18, `hombre: ${h}`);
  const m = B.navy({ sex: 'm', cm: 165, waist: 72, neck: 32, hip: 98 });
  assert.ok(m > 24 && m < 30, `mujer: ${m}`);
});

test('faltan datos o valores imposibles → nada', () => {
  assert.equal(B.navy({ sex: 'h', cm: 180, waist: 85 }), null);
  assert.equal(B.navy({ sex: 'm', cm: 165, waist: 72, neck: 32 }), null);      // mujer sin cadera
  assert.equal(B.navy({ sex: null, cm: 180, waist: 85, neck: 38 }), null);
  assert.equal(B.navy({ sex: 'h', cm: 180, waist: 30, neck: 38 }), null);
  assert.equal(B.navy({ sex: 'h', cm: 180, waist: 45, neck: 44 }), null);      // sale menos de 2 %
});

test('cintura ÷ estatura y evolución', () => {
  assert.equal(B.ratio(85, 180), 0.47);
  assert.equal(B.ratio(85, null), null);
  const hist = B.history([{ date: '2026-10-01', v: { cintura: 90, cuello: 38 } }, { date: '2026-11-01', v: { cintura: 86 } }, { date: '2026-11-05', v: { brazo: 35 } }], { sex: 'h', cm: 180 });
  assert.equal(hist.length, 3);
  assert.ok(hist[1].pct < hist[0].pct);
  assert.equal(hist[1].ratio, 0.48);
});
