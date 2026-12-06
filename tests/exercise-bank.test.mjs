// Tests del banco de fotos de ejercicios y del emparejado de nombres (v3.6.0). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const B = require('../exercise-bank.js');
const M = require('../exercise-bank-match.js');
const I = require('../exercise-images.js');
const C = require('../exercise-catalog.js');
const root = new URL('../', import.meta.url);
const P = M.prepare(B.items);
const nameOf = name => { const id = M.best(name, P); return id ? B.byId.get(id).name : null; };

test('el banco tiene más de 600 ejercicios y todas sus fotos existen (WebP pequeños)', () => {
  assert.ok(B.items.length > 600);
  for (const it of B.items) for (const f of B.get(it.id)) {
    const p = new URL(f, root);
    assert.ok(existsSync(p), f);
    if (f.includes('/bank/')) assert.ok(readFileSync(p).length < 30000, f);
  }
  assert.equal(B.get('no-existe'), null);
});
test('todos los ejercicios del catálogo tienen foto', () => {
  for (const ex of C.exercises) assert.ok(I.get(ex.id), ex.id);
  for (const f of I.files()) assert.ok(existsSync(new URL(f, root)), f);
});
test('nombres de Hevy en inglés', () => {
  const cases = {
    'Bench Press (Barbell)': 'Barbell Bench Press - Medium Grip', 'Bench Press (Dumbbell)': 'Dumbbell Bench Press',
    'Squat (Barbell)': 'Barbell Squat', 'Lat Pulldown (Cable)': 'Wide-Grip Lat Pulldown', 'Pull Up': 'Pullups',
    'Pull Up (Assisted)': 'Pullups', 'Bicep Curl (Barbell)': 'Barbell Curl', 'Bicep Curl (Dumbbell)': 'Dumbbell Bicep Curl',
    'Hammer Curl (Dumbbell)': 'Hammer Curls', 'Overhead Press (Barbell)': 'Standing Military Press', 'Crunch': 'Crunches',
    'Lateral Raise (Dumbbell)': 'Side Lateral Raise', 'Hip Abduction (Machine)': 'Thigh Abductor', 'Jump Rope': 'Rope Jumping',
    'Seated Leg Curl (Machine)': 'Seated Leg Curl', 'Dumbbell Row': 'One-Arm Dumbbell Row', 'Butterfly (Pec Deck)': 'Butterfly',
  };
  for (const [hevy, bank] of Object.entries(cases)) assert.equal(nameOf(hevy), bank, hevy);
});
test('nombres de Hevy en español', () => {
  const cases = {
    'Press de Banca (Barra)': 'Barbell Bench Press - Medium Grip', 'Sentadilla (Barra)': 'Barbell Squat',
    'Jalón al Pecho (Polea)': 'Wide-Grip Lat Pulldown', 'Peso Muerto (Barra)': 'Barbell Deadlift', 'Dominadas': 'Pullups',
    'Curl Martillo (Mancuerna)': 'Hammer Curls', 'Remo con Barra': 'Bent Over Barbell Row', 'Prensa de Piernas (Máquina)': 'Leg Press',
    'Curl Femoral Tumbado (Máquina)': 'Lying Leg Curls', 'Press Francés (Barra)': 'EZ-Bar Skullcrusher',
  };
  for (const [hevy, bank] of Object.entries(cases)) assert.equal(nameOf(hevy), bank, hevy);
});
test('el material cuenta y lo inventado no tiene foto', () => {
  assert.notEqual(nameOf('Wrist Curl (Barbell)'), 'Barbell Curl');
  assert.equal(nameOf('Mi rutina rara de Pepe'), null);
  assert.equal(nameOf(''), null);
  assert.deepEqual(M.search('', P), []);
  assert.ok(M.search('curl', P).length > 5);
});
test('el banco se guarda para usarlo sin conexión', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  assert.match(sw, /exercise-bank\.js/);
  assert.match(sw, /ExerciseBank\.files\(\)/);
});
