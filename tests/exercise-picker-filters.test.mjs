import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Filters = require('../exercise-picker-filters.js');
const rows = [
  { name: 'Usado', muscle: 'Pecho', times: 8, exercise: { fav: false } },
  { name: 'Favorito poco usado', muscle: 'Espalda', times: 1, exercise: { fav: true } },
  { name: 'Favorito frecuente', muscle: 'Pecho', times: 5, exercise: { fav: true } },
  { name: 'Nuevo', muscle: 'Pecho', times: 0, exercise: {} },
];

test('filtra por grupo muscular y Todos conserva todas las filas', () => {
  assert.deepEqual(Filters.byMuscle(rows, 'Pecho').map(row => row.name), ['Usado', 'Favorito frecuente', 'Nuevo']);
  assert.equal(Filters.byMuscle(rows, '').length, rows.length);
});

test('los favoritos salen primero y después se ordena por uso y nombre', () => {
  assert.deepEqual(Filters.favoritesFirst(rows).map(row => row.name), [
    'Favorito frecuente', 'Favorito poco usado', 'Usado', 'Nuevo',
  ]);
});
