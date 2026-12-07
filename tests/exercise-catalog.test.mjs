// Tests del catálogo de ejercicios y de qué foto le toca a cada uno (C57). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../exercise-catalog.js');
const I = require('../exercise-images.js');
const M = require('../exercise-image-match.js');
const root = new URL('../', import.meta.url);
const has = id => !!I.get(id);
const idx = M.buildIndex(C.exercises, has);
const pick = name => M.imageIdFor({ name }, idx, has);

test('key quita tildes, mayúsculas y palabras de relleno', () => {
  assert.equal(M.key('Press de Banca con Barra'), 'press banca barra');
  assert.equal(M.key('  Extensión  de  Cuádriceps '), 'extension cuadriceps');
  assert.equal(M.key(''), '');
  assert.equal(M.key(null), '');
});
test('variants entiende el material entre paréntesis de Hevy', () => {
  assert.deepEqual(M.variants('Bench Press (Barbell)'), ['bench press barbell', 'barbell bench press', 'bench press']);
  assert.deepEqual(M.variants('Dominadas'), ['dominadas']);
});
test('buildIndex solo guarda ejercicios con foto y no pisa el primero', () => {
  const cat = [{ id: 'a', name: 'Uno', aliases: ['Común'] }, { id: 'b', name: 'Dos', aliases: ['común'] }, { id: 'c', name: 'Tres' }];
  const map = M.buildIndex(cat, id => id !== 'c');
  assert.equal(map.get('comun'), 'a');
  assert.equal(map.get('dos'), 'b');
  assert.equal(map.has('tres'), false);
});
test('imageIdFor con tildes, alias en inglés y otros nombres', () => {
  assert.equal(pick('Extensión de cuádriceps'), 'extension-cuadriceps');
  assert.equal(pick('EXTENSION DE CUADRICEPS'), 'extension-cuadriceps');
  assert.equal(pick('Leg Extension (Machine)'), 'extension-cuadriceps');
  assert.equal(pick('Hip Thrust (Barbell)'), 'hip-thrust');
  assert.equal(pick('pec deck'), 'pec-deck');
  assert.equal(pick('Curl martillo'), 'curl-martillo');
  assert.equal(pick('Un ejercicio inventado'), null);
});
test('catalogId manda sobre el nombre', () => {
  assert.equal(M.imageIdFor({ name: 'Bench Press (Barbell)', catalogId: 'dominadas' }, idx, has), 'dominadas');
});
test('cada ejercicio con foto propia tiene sus dos archivos en img/ex/', () => {
  const ids = new Set(C.exercises.map(e => e.id));
  for (const id of I.ids()) {
    assert.ok(ids.has(id), id);
    for (const n of [0, 1]) assert.ok(existsSync(new URL(`img/ex/${id}-${n}.webp`, root)), `${id}-${n}`);
  }
});
test('el buscador del catálogo pide todas las palabras y filtra', () => {
  assert.ok(C.search('press banca').some(e => e.id === 'press-banca-barra'));
  assert.ok(C.search('BÍCEPS').length > 3);
  assert.ok(C.search('', { muscle: 'Core' }).every(e => e.muscle === 'Core'));
  assert.deepEqual(C.search('press zzz'), []);
  assert.equal(C.normalize('  Tríceps   Polea '), 'triceps polea');
});
