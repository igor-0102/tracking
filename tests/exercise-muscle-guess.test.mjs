// Tests del grupo muscular adivinado (exercise-muscle-guess.js, C41). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../exercise-muscle-guess.js');

test('guess: solo adivina si está en «Otro» y el banco tiene un grupo válido', () => {
  assert.deepEqual(M.guess({ muscle: 'Otro' }, { muscle: 'Pecho' }), { muscle: 'Pecho', guessed: true });
  assert.deepEqual(M.guess({}, { muscle: 'Espalda' }), { muscle: 'Espalda', guessed: true });
  assert.deepEqual(M.guess({ muscle: 'Piernas' }, { muscle: 'Pecho' }), { muscle: 'Piernas', guessed: false });
  assert.deepEqual(M.guess({ muscle: 'Otro' }, null), { muscle: 'Otro', guessed: false });
  assert.deepEqual(M.guess({ muscle: 'Otro' }, { muscle: 'Otro' }), { muscle: 'Otro', guessed: false });
});

test('guess: nunca pisa un grupo elegido por el usuario, aunque sea «Otro»', () => {
  assert.deepEqual(M.guess({ muscle: 'Otro', muscleByUser: true }, { muscle: 'Pecho' }), { muscle: 'Otro', guessed: false });
});

test('forEx sin banco cargado (Node): no rompe y no adivina', () => {
  assert.deepEqual(M.forEx({ id: 'a', name: 'Bench', muscle: 'Otro' }), { muscle: 'Otro', guessed: false });
  assert.equal(M.label(null), 'Otro');
});
