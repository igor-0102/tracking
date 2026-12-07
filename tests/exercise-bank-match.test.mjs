// Tests del emparejado de nombres con el banco de fotos (C56, exercise-bank-match.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const B = require('../exercise-bank.js');
const M = require('../exercise-bank-match.js');
const P = M.prepare(B.items);
const nameOf = name => { const id = M.best(name, P); return id ? B.byId.get(id).name : null; };

test('press de banca con barra en inglés y en español', () => {
  assert.equal(nameOf('Bench Press (Barbell)'), 'Barbell Bench Press - Medium Grip');
  assert.equal(nameOf('Press de Banca (Barra)'), 'Barbell Bench Press - Medium Grip');
  assert.equal(nameOf('Incline Bench Press (Barbell)'), 'Barbell Incline Bench Press - Medium Grip');
  assert.equal(nameOf('Decline Bench Press (Barbell)'), 'Decline Barbell Bench Press');
});
test('curl de bíceps con mancuernas, con y sin paréntesis', () => {
  assert.equal(nameOf('Curl de Bíceps (Mancuerna)'), 'Dumbbell Bicep Curl');
  assert.equal(nameOf('curl de biceps con mancuernas'), 'Dumbbell Bicep Curl');
});
test('mayúsculas, tildes y paréntesis no cambian el resultado', () => {
  const base = nameOf('Bench Press (Barbell)');
  for (const v of ['BENCH PRESS (BARBELL)', 'bench press barbell', 'Bench  Press   (Barbell) ']) assert.equal(nameOf(v), base, v);
  assert.equal(nameOf('Extensión de Cuádriceps (Máquina)'), nameOf('Extension de Cuadriceps (Maquina)'));
  assert.equal(nameOf('Extensión de Cuádriceps (Máquina)'), 'Leg Extensions');
});
test('más nombres de Hevy en español', () => {
  const cases = {
    'Elevación Lateral (Mancuerna)': 'Side Lateral Raise', 'Remo Sentado (Polea)': 'Seated Cable Rows',
    'Hip Thrust (Barra)': 'Barbell Hip Thrust', 'Encogimientos (Mancuerna)': 'Dumbbell Shrug', 'Plancha': 'Plank',
    'Zancadas (Mancuerna)': 'Dumbbell Lunges', 'Press Militar (Barra)': 'Standing Military Press',
  };
  for (const [hevy, bank] of Object.entries(cases)) assert.equal(nameOf(hevy), bank, hevy);
});
test('parse traduce, separa el material y aparta «press»', () => {
  const q = M.parse('Press de Banca (Barra)');
  assert.deepEqual([...q.core], ['bench']);
  assert.equal(q.equip, 'barbell');
  assert.equal(q.press, true);
  const r = M.parse('Curl Martillo (Mancuernas)');
  assert.ok(r.core.has('curl') && r.core.has('hammer'));
  assert.equal(r.equip, 'dumbbell');
  assert.equal(r.press, false);
});
test('un nombre parecido pero distinto queda por debajo de MIN', () => {
  const q = M.parse('Wrist Curl (Barbell)');
  const curl = P.find(b => B.byId.get(b.id).name === 'Barbell Curl');
  assert.ok(M.score(q, curl) < M.MIN);
  assert.notEqual(nameOf('Wrist Curl (Barbell)'), 'Barbell Curl');
});
test('lo inventado o vacío no empareja', () => {
  assert.equal(nameOf('Mi rutina rara de Pepe'), null);
  assert.equal(nameOf('de con la'), null);
  assert.equal(nameOf(''), null);
  assert.equal(nameOf(null), null);
  assert.equal(M.best('Bench Press (Barbell)', P, 5), null);
});
test('search ordena por puntuación y respeta el límite', () => {
  const ids = M.search('bench press', P, 5);
  assert.equal(ids.length, 5);
  assert.equal(B.byId.get(ids[0]).name, 'Barbell Bench Press - Medium Grip');
  const q = M.parse('bench press'), scores = ids.map(id => M.score(q, P.find(b => b.id === id)));
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i - 1] >= scores[i], `${scores[i - 1]} ≥ ${scores[i]}`);
  assert.deepEqual(M.search('zzzz', P), []);
});
test('el material distinto resta puntos', () => {
  const q = M.parse('Bench Press (Dumbbell)');
  const bar = P.find(b => B.byId.get(b.id).name === 'Barbell Bench Press - Medium Grip');
  const db = P.find(b => B.byId.get(b.id).name === 'Dumbbell Bench Press');
  assert.ok(M.score(q, db) > M.score(q, bar));
});
