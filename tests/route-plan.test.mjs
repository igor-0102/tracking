// Tests de las rutas para correr (C21). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../route-plan.js');
const north = (m, ele) => ({ lat: 43 + m / 111195, lon: -2, ...(ele != null ? { ele } : {}) });

test('ida y vuelta repite los puntos al revés sin duplicar el giro', () => {
  const p = [north(0), north(100), north(200)];
  assert.deepEqual(R.outAndBack(p), [p[0], p[1], p[2], p[1], p[0]]);
  assert.deepEqual(R.outAndBack([p[0]]), [p[0]]);
});
test('resumen: km, tiempo con tu ritmo y desnivel solo si hay altitud', () => {
  const s = R.summary([north(0), north(1000), north(2000)], 300);
  assert.equal(s.km, 2);
  assert.equal(s.estSec, 600);
  assert.equal(s.gainM, null);
  const e = R.summary([north(0, 10), north(500, 30), north(1000, 50)]);
  assert.ok(e.gainM > 0 && e.lossM === 0);   // altitud suavizada por Geo
  assert.equal(e.estSec, null);
});
test('distancia a la ruta y aviso de salirse con margen', () => {
  const route = [north(0), north(1000)];
  const side = m => ({ lat: 43 + 500 / 111195, lon: -2 + m / (111320 * Math.cos(43 * Math.PI / 180)) });
  assert.ok(Math.abs(R.distanceToRoute(side(40), route) - 40) < 1);
  assert.equal(R.offRoute(side(40), route), false);
  assert.equal(R.offRoute(side(60), route), true);
  assert.equal(R.offRoute(side(40), route, true), true);     // aún no ha vuelto (más de 30 m)
  assert.equal(R.offRoute(side(20), route, true), false);
  assert.equal(R.distanceToRoute(north(0), []), Infinity);
});
