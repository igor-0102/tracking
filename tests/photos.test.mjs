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
