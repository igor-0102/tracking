import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const hints = require('../info-hints-data.js');
const required = [
  'oneRm', 'volume', 'workSets', 'warmup', 'superset', 'personalRecord', 'rest', 'tmb', 'get',
  'deficitSurplus', 'macros', 'protein', 'carbohydrates', 'fat', 'gramsPerKg', 'sevenDayAverage',
  'goalProjection', 'dietCompliance', 'cheatMeal',
];

test('todos los términos técnicos tienen una ayuda breve de dos a cuatro frases', () => {
  assert.deepEqual(Object.keys(hints).sort(), [...required].sort());
  for (const [id, hint] of Object.entries(hints)) {
    assert.ok(hint.label && hint.pattern && hint.text, `${id} tiene etiqueta, patrón y explicación`);
    const sentences = hint.text.split(/[.!?]+/).filter(sentence => sentence.trim());
    assert.ok(sentences.length >= 2 && sentences.length <= 4, `${id} tiene de dos a cuatro frases`);
    assert.ok(new RegExp(hint.pattern, 'i').test(hint.label), `${id} incluye el término de su etiqueta`);
  }
});

test('hay explicaciones específicas para el ajuste sobre el GET y el perfil TMB/GET', () => {
  assert.match(hints.get.text, /gasto energético total/i);
  assert.match(hints.tmb.text, /reposo/i);
});
