import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { searchExercises } = require('../exercise-picker-search.js');
const catalog = [
  { id: 'triceps-polea', name: 'Tríceps en polea', muscle: 'Tríceps', equipment: 'Polea', aliases: [] },
  { id: 'press-banca', name: 'Press de banca con barra', muscle: 'Pecho', equipment: 'Barra', aliases: [] },
];

test('busca fragmentos sin distinguir mayúsculas ni tildes', () => {
  assert.deepEqual(searchExercises('triceps', catalog).catalogRows.map(row => row.name), ['Tríceps en polea']);
  assert.deepEqual(searchExercises('banc', catalog).catalogRows.map(row => row.name), ['Press de banca con barra']);
});

test('incluye ejercicios propios y prioriza el propio si coincide con el catálogo', () => {
  const own = [
    { id: 'own-press', name: 'PRESS DE BANCA CON BARRA', muscle: 'Pecho propio' },
    { id: 'own-custom', name: 'Elevación de rodillas', muscle: 'Abdomen' },
  ];
  const result = searchExercises('press', catalog, own);
  assert.equal(result.catalogRows.length, 1);
  assert.equal(result.catalogRows[0].key, 'own-press');
  assert.equal(result.catalogRows[0].name, own[0].name);
  assert.equal(result.catalogRows[0].item, null);
  assert.deepEqual(result.personalRows, []);
  assert.deepEqual(searchExercises('rodillas', catalog, own).personalRows.map(row => row.key), ['own-custom']);
});

test('requiere que todos los términos escritos coincidan', () => {
  assert.equal(searchExercises('press piernas', catalog).catalogRows.length, 0);
});
