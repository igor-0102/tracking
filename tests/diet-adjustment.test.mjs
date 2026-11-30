// Conversiones entre el ajuste porcentual y su equivalente en kcal/día.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const adjustment = require('../diet-adjustment.js');

test('convierte de porcentaje a kcal y de kcal a porcentaje con el mismo GET', () => {
  const difference = adjustment.caloriesForAdjustment(2400, -20);
  assert.equal(difference, -480);
  assert.equal(adjustment.percentForAdjustment(2400, difference), -20);
});

test('parsea decimales con coma y signos menos tipográficos', () => {
  assert.equal(adjustment.parseNumber('−800,5'), -800.5);
  assert.equal(adjustment.parseNumber('no es un número'), null);
});

test('no convierte un GET vacío ni un valor no numérico', () => {
  assert.equal(adjustment.caloriesForAdjustment(null, 10), null);
  assert.equal(adjustment.percentForAdjustment(2400, null), null);
});
