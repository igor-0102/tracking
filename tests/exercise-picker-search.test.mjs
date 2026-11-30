import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { searchExercises, nameKey } = require('../exercise-picker-search.js');
const catalog = [
  { id: 'triceps-polea', name: 'Tríceps en polea', muscle: 'Tríceps', equipment: 'Polea', aliases: ['pushdown'] },
  { id: 'press-banca', name: 'Press banca con barra', muscle: 'Pecho', equipment: 'Barra', aliases: ['bench press'] },
];
const names = rows => rows.map(row => row.name);

test('busca fragmentos sin distinguir mayúsculas ni tildes', () => {
  assert.deepEqual(names(searchExercises('triceps', catalog).catalogRows), ['Tríceps en polea']);
  assert.deepEqual(names(searchExercises('BANC', catalog).catalogRows), ['Press banca con barra']);
  assert.deepEqual(names(searchExercises('pushdown', catalog).catalogRows), ['Tríceps en polea']);
});

test('requiere que todas las palabras escritas coincidan', () => {
  assert.equal(searchExercises('press piernas', catalog).catalogRows.length, 0);
});

test('las palabras de relleno no crean duplicados', () => {
  assert.equal(nameKey('Press de banca con barra'), nameKey('press banca  barra'));
  const own = [{ id: 'own-press', name: 'Press de banca con barra', muscle: 'Pecho' }];
  const result = searchExercises('press', catalog, own);
  assert.deepEqual(names(result.personalRows), ['Press de banca con barra']);
  assert.deepEqual(result.catalogRows, []);
});

test('tu ejercicio hereda los alias del catálogo para encontrarlo', () => {
  const own = [{ id: 'own-press', name: 'PRESS BANCA CON BARRA', muscle: 'Pecho' }];
  assert.deepEqual(searchExercises('bench', catalog, own).personalRows.map(row => row.key), ['own-press']);
});

test('tus ejercicios van primero, ordenados por uso', () => {
  const own = [{ id: 'a', name: 'Curl martillo', muscle: 'Bíceps' }, { id: 'b', name: 'Elevación de rodillas', muscle: 'Core' }];
  const uses = { a: 2, b: 7 };
  const result = searchExercises('', catalog, own, id => uses[id]);
  assert.deepEqual(result.personalRows.map(row => row.key), ['b', 'a']);
  assert.equal(result.personalRows[0].times, 7);
  assert.equal(result.catalogRows.length, 2);
});
