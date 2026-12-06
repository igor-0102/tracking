// Tests de la predicción de marcas (C36). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const P = createRequire(import.meta.url)('../run-predict.js');
const act = (date, efforts, type = 'run') => ({ id: date, date, type, efforts: efforts.map(([label, min]) => ({ label, ms: min * 60000 })) });

test('solo cuentan las marcas de los últimos 90 días y del mismo tipo', () => {
  const acts = [act('2026-01-01', [['5 km', 20]]), act('2026-11-01', [['5 km', 25]]), act('2026-11-02', [['5 km', 18]], 'ride')];
  assert.deepEqual(P.recentBests(acts, '2026-12-06').map(b => b.ms), [25 * 60000]);
  assert.deepEqual(P.predict([], '2026-12-06'), []);
});
test('Riegel: 10 km a partir de 5 km en 25 min ≈ 52:07', () => {
  const r = P.predict([act('2026-12-01', [['1 km', 4.5], ['5 km', 25]])], '2026-12-06');
  const ten = r.find(x => x.label === '10 km');
  assert.equal(Math.round(ten.ms / 1000), 3127);
  assert.equal(ten.from.label, '5 km');
  assert.equal(r.find(x => x.label === '5 km').exact, true);
  assert.equal(r.find(x => x.label === '5 km').ms, 25 * 60000);
});
test('para la maratón usa la marca de distancia más larga disponible', () => {
  const r = P.predict([act('2026-12-01', [['5 km', 25], ['Media maratón', 120]])], '2026-12-06');
  assert.equal(r.find(x => x.label === 'Maratón').from.label, 'Media maratón');
  assert.equal(r.find(x => x.label === '10 km').from.label, '5 km');
});
test('ritmos de entrenamiento a partir del ritmo de 5 km', () => {
  assert.deepEqual(P.trainingPaces(300), { easy: [366, 405], tempo: [321, 333], intervals: [291, 303] });
  assert.equal(P.trainingPaces(0), null);
});
