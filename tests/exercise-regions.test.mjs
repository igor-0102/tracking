import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BodyMap = require('../body-map.js');
const Catalog = require('../exercise-catalog.js');
const Regions = require('../exercise-regions.js');

test('todos los ejercicios del catálogo tienen al menos una zona principal y válida', () => {
  for (const exercise of Catalog.exercises) {
    const regions = Regions.catalogRegions(exercise);
    assert.ok(regions.primary.length, `${exercise.name} necesita una zona principal`);
    assert.ok(regions.primary.every(region => Object.hasOwn(BodyMap.REGIONS, region)), exercise.name);
    assert.ok(regions.secondary.every(region => Object.hasOwn(BodyMap.REGIONS, region)), exercise.name);
  }
});

test('cada zona del mapa tiene al menos dos ejercicios del catálogo', () => {
  for (const [region, label] of Object.entries(BodyMap.REGIONS)) {
    const count = Catalog.exercises.filter(ex => {
      const zones = Regions.catalogRegions(ex);
      return zones.primary.includes(region) || zones.secondary.includes(region);
    }).length;
    assert.ok(count >= 2, `${label} tiene ${count} ejercicios`);
  }
});

test('los patrones especiales distinguen curl femoral, sentadilla y elevación lateral', () => {
  assert.deepEqual(Regions.catalogRegions({ name: 'Curl femoral tumbado', muscle: 'Otro' }).primary, ['isquios']);
  assert.deepEqual(Regions.catalogRegions({ name: 'Sentadilla', muscle: 'Otro' }).primary, ['cuadriceps', 'gluteos']);
  assert.deepEqual(Regions.catalogRegions({ name: 'Elevación lateral', muscle: 'Otro' }).primary, ['deltoides']);
});

test('un ejercicio propio usa sus grupos musculares principales y secundarios', () => {
  assert.deepEqual(Regions.userRegions({ name: 'Movimiento nuevo', muscle: 'Pecho', guide: { secondaryMuscles: ['Tríceps'] } }), {
    primary: ['pecho'], secondary: ['triceps'],
  });
});

test('clasifica por músculo principal o secundario y acepta varias zonas', () => {
  const exercise = { primary: ['pecho'], secondary: ['triceps'] };
  assert.equal(Regions.classify(exercise, new Set(['pecho', 'biceps'])), 'primary');
  assert.equal(Regions.classify(exercise, new Set(['triceps'])), 'secondary');
  assert.equal(Regions.classify(exercise, new Set(['gemelos'])), '');
});
