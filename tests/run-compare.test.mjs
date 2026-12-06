// Tests de comparar actividades (C37). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const C = createRequire(import.meta.url)('../run-compare.js');
const a = (id, km, type = 'run', date = '2026-12-01') => ({ id, km, type, date, movingSec: km * 300, gainM: 10 });

test('candidatas: mismo tipo, ±20 % de distancia, sin ella misma y de la más parecida', () => {
  const me = a('me', 10);
  const list = [me, a('x', 12.5), a('y', 8.1), a('z', 10.2), a('w', 10, 'ride'), a('v', 11.9)];
  assert.deepEqual(C.candidates(list, me).map(x => x.id), ['z', 'v', 'y']);
  assert.deepEqual(C.candidates(list, { id: 'q', km: 0, type: 'run' }), []);
});
test('diferencias de tiempo, distancia, desnivel y ritmo', () => {
  const d = C.diff({ km: 5, movingSec: 1500, gainM: 20 }, { km: 5.2, movingSec: 1456, gainM: 35 });
  assert.deepEqual(d, { km: 0.2, movingSec: -44, gainM: 15, paceSecPerKm: -20, paceA: 300, paceB: 280 });
});
test('parciales emparejados por km con el más rápido marcado', () => {
  const p = C.pairSplits([{ timeMs: 300000 }, { timeMs: 290000 }, { timeMs: 100000, complete: false }], [{ timeMs: 310000 }, { timeMs: 280000 }]);
  assert.deepEqual(p.map(x => x.faster), ['a', 'b', null]);
  assert.equal(p[2].b, null);
});
