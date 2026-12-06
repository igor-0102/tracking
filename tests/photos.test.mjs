// Tests de la lógica pura de fotos de progreso. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Photos = createRequire(import.meta.url)('../photos.js');

test('agrupa por fecha de más reciente a más antigua y ordena posturas', () => {
  const groups = Photos.groupByDate([
    { id: 'a', date: '2026-02-01', posture: 'espalda' },
    { id: 'b', date: '2026-01-02', posture: 'perfil' },
    { id: 'c', date: '2026-02-01', posture: 'frente' },
  ]);
  assert.deepEqual(groups.map(group => group.date), ['2026-02-01', '2026-01-02']);
  assert.deepEqual(groups[0].photos.map(photo => photo.posture), ['frente', 'espalda']);
});
test('ignora fechas y posturas inválidas', () => {
  assert.deepEqual(Photos.groupByDate([{ date: '2026-02-31', posture: 'frente' }, { date: '2026-02-01', posture: 'lado' }]), []);
});
test('prefiere el peso del mismo día', () => {
  const result = Photos.weightForDate([{ date: '2026-01-01', kg: 70 }, { date: '2026-01-03', kg: 71 }], '2026-01-03');
  assert.deepEqual(result, { date: '2026-01-03', kg: 71, exact: true });
});
test('busca el peso más cercano y desempata por fecha anterior', () => {
  const result = Photos.weightForDate([{ date: '2026-01-04', kg: 72 }, { date: '2026-01-02', kg: 70 }], '2026-01-03');
  assert.deepEqual(result, { date: '2026-01-02', kg: 70, exact: false });
});
test('genera id y nombre de archivo con fecha y postura', () => {
  assert.equal(Photos.photoId('2026-06-07', 'frente'), '2026-06-07_frente');
  assert.equal(Photos.filename('2026-06-07', 'frente'), '2026-06-07_frente.jpg');
});

const SAMPLE = [
  { id: '1', date: '2026-01-05', posture: 'perfil' },
  { id: '2', date: '2026-01-05', posture: 'frente' },
  { id: '3', date: '2026-02-10', posture: 'frente' },
  { id: '4', date: '2026-03-01', posture: 'espalda' },
  { id: '5', date: '2025-12-31', posture: 'frente' },
];
test('portada de cada día: «Frente» primero y número de fotos', () => {
  const map = Photos.coverByDate(SAMPLE);
  assert.equal(map.get('2026-01-05').photo.id, '2');
  assert.equal(map.get('2026-01-05').count, 2);
  assert.equal(map.get('2026-03-01').photo.posture, 'espalda');
  assert.equal(map.size, 4);
});
test('recuentos por año y por mes', () => {
  assert.deepEqual(Photos.countIn(SAMPLE, 2026), { days: 3, photos: 4 });
  assert.deepEqual(Photos.countIn(SAMPLE, '2026-01'), { days: 1, photos: 2 });
  assert.deepEqual(Photos.countIn(SAMPLE, '2024'), { days: 0, photos: 0 });
});
test('comparar: primera y última fecha de la postura con más fotos', () => {
  const c = Photos.defaultComparison(SAMPLE);
  assert.deepEqual([c.posture, c.from, c.to], ['frente', '2025-12-31', '2026-02-10']);
  assert.deepEqual(Photos.defaultComparison(SAMPLE, 'espalda').dates, ['2026-03-01']);
  assert.equal(Photos.defaultComparison([], 'frente'), null);
});
test('diferencias de peso y medidas entre dos fechas', () => {
  const weights = [{ date: '2026-01-05', kg: 80 }, { date: '2026-02-09', kg: 78.4 }];
  const measures = [{ date: '2026-01-01', v: { cintura: 90, brazo: 35 } }, { date: '2026-02-01', v: { cintura: 87.5 } }];
  const d = Photos.differences(weights, measures, '2026-01-05', '2026-02-10');
  assert.equal(d.kg, -1.6);
  assert.deepEqual(d.measures, [{ key: 'cintura', cm: -2.5 }, { key: 'brazo', cm: 0 }]);
  assert.equal(Photos.differences([], [], '2026-01-01', '2026-02-01').kg, null);
});

test('folderPhotos: quita las que ya están en la app y marca sin postura', () => {
  const app = [{ date: '2026-03-01', posture: 'frente', blob: { size: 500 } }];
  const folder = [
    { uri: 'u1', name: '2026-03-01_frente.jpg', date: '2026-03-01', size: 999 },   // mismo nombre
    { uri: 'u2', name: 'IMG_1.jpg', date: '2026-03-01', size: 500 },                // misma fecha y tamaño
    { uri: 'u3', name: 'IMG_2.jpg', date: '2026-03-02', size: 700 },
    { uri: 'u4', name: 'IMG_3.jpg', date: 'mal', size: 1 },
  ];
  const out = Photos.folderPhotos(app, folder);
  assert.deepEqual(out.map(p => [p.uri, p.posture, p.folder]), [['u3', 'sin', true]]);
});

test('folderPhotos: respeta la postura elegida y las ocultas', () => {
  const folder = [{ uri: 'a', name: 'a.jpg', date: '2026-03-02', size: 1 }, { uri: 'b', name: 'b.jpg', date: '2026-03-03', size: 2 }];
  const out = Photos.folderPhotos([], folder, { a: { posture: 'perfil' }, b: { hidden: true } });
  assert.deepEqual(out.map(p => [p.uri, p.posture]), [['a', 'perfil']]);
  const groups = Photos.groupByDate(out);
  assert.equal(groups.length, 1);
});

test('groupByDate acepta fotos sin postura y las pone al final', () => {
  const g = Photos.groupByDate([{ id: 'x', date: '2026-01-01', posture: 'sin' }, { id: 'y', date: '2026-01-01', posture: 'frente' }]);
  assert.deepEqual(g[0].photos.map(p => p.id), ['y', 'x']);
});
