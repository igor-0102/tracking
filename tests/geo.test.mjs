// Tests de los cálculos puros de recorridos. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Geo = createRequire(import.meta.url)('../geo.js');
const point = (meters, seconds, ele = 0) => ({ lat: 0, lon: meters / Geo.EARTH_M * 180 / Math.PI, t: seconds * 1000, ele });
const sampledRoute = (distanceM, seconds, intervalSeconds = 100) => {
  const count = Math.ceil(seconds / intervalSeconds);
  return Array.from({ length: count + 1 }, (_, i) => point(distanceM * i / count, seconds * i / count));
};
const near = (actual, expected, tolerance = 0.1) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} no está cerca de ${expected}`);

test('calcula distancias con Haversine y filtra coordenadas inválidas', () => {
  near(Geo.distanceMeters({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 111195, 3);
  assert.equal(Geo.cleanPoints([{ lat: 0, lon: 0 }, { lat: 91, lon: 0 }, null]).length, 1);
});
test('devuelve distancia total y distancia por tramo', () => {
  const result = Geo.analyze([point(0, 0), point(100, 100), point(300, 200)]);
  near(result.distanceM, 300);
  assert.equal(result.segments.length, 2);
  near(result.segments[0].distanceM, 100);
});
test('separa tiempo total y tiempo en movimiento, ignorando pausas y huecos largos', () => {
  const result = Geo.analyze([point(0, 0), point(100, 100), point(100, 600), point(200, 700)]);
  assert.equal(result.totalTimeMs, 700000);
  assert.equal(result.movingTimeMs, 200000);
  near(result.movingDistanceM, 200);
});
test('suaviza altitud y filtra el ruido menor que tres metros', () => {
  const points = [100, 101, 102, 104, 103].map((ele, i) => point(i * 10, i * 10, ele));
  assert.deepEqual(Geo.elevationChanges(points, { windowSize: 1 }), { gainM: 4, lossM: 0 });
  assert.equal(Geo.smoothedElevations([{ ele: 100 }, { ele: 110 }, { ele: 101 }])[1], 101);
});
test('calcula ritmo medio en kilómetros o millas', () => {
  near(Geo.pace(300000, 1000, 'km'), 300);
  near(Geo.pace(300000, 1609.344, 'mi'), 300);
  assert.equal(Geo.pace(1000, 0), null);
});
test('incluye el ritmo de cada tramo en la unidad elegida', () => {
  const result = Geo.analyze(sampledRoute(1000, 300), { unit: 'mi' });
  near(result.segments[0].paceSecPerUnit, 482.8032, 0.01);
  assert.equal(result.segments[0].paceUnit, 'min/mi');
});
test('genera parciales completos y parciales para la distancia restante', () => {
  const result = Geo.analyze(sampledRoute(2500, 1500));
  assert.deepEqual(result.splits.map(split => split.complete), [true, true, false]);
  assert.deepEqual(result.splits.map(split => Math.round(split.distanceM)), [1000, 1000, 500]);
  result.splits.forEach(split => near(split.paceSecPerKm, 600));
});
test('encuentra mejores marcas dentro de la distancia recorrida', () => {
  const points = sampledRoute(5000, 2000);
  const efforts = Geo.analyze(points).bestEfforts;
  assert.equal(efforts.find(item => item.label === '1 km').timeMs, 400000);
  assert.equal(efforts.find(item => item.label === '5 km').timeMs, 2000000);
  assert.equal(efforts.find(item => item.label === '10 km').timeMs, null);
});
test('estima calorías usando el peso y el MET del ritmo', () => {
  near(Geo.calories(5000, 1800000, 70), 404.25, 0.1);
  assert.equal(Geo.calories(0, 1000, 70), null);
});
test('simplifica el trazado y conserva inicio y final', () => {
  const points = Array.from({ length: 11 }, (_, i) => point(i * 10, i));
  const reduced = Geo.simplify(points, 1);
  assert.equal(reduced.length, 2);
  assert.equal(reduced[0].lon, points[0].lon);
  assert.equal(reduced.at(-1).lon, points.at(-1).lon);
});
test('calcula la caja de límites o null si no hay puntos válidos', () => {
  assert.deepEqual(Geo.bounds([{ lat: 1, lon: 2 }, { lat: -3, lon: 5 }]), { minLat: -3, minLon: 2, maxLat: 1, maxLon: 5 });
  assert.equal(Geo.bounds([]), null);
});
