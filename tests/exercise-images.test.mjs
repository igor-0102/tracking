// Tests de las fotos de ejercicios (D4 y C26a). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const I = require('../exercise-images.js');
const M = require('../exercise-image-match.js');
const C = require('../exercise-catalog.js');
const root = new URL('../', import.meta.url);

test('todos los archivos de fotos existen y son WebP pequeños', () => {
  for (const f of I.files()) {
    const p = new URL(f, root);
    assert.ok(existsSync(p), f);
    const b = readFileSync(p);
    assert.equal(b.toString('ascii', 8, 12), 'WEBP', f);
    assert.ok(b.length < 40000, `${f} pesa ${b.length}`);
  }
});
test('cada foto es de un ejercicio del catálogo y casi todos tienen foto', () => {
  const ids = new Set(C.exercises.map(e => e.id));
  for (const id of I.ids()) assert.ok(ids.has(id), id);
  assert.ok(I.ids().length >= C.exercises.length - 5);
  assert.equal(I.get('no-existe'), null);
  assert.deepEqual(I.get('press-banca-barra'), ['img/ex/press-banca-barra-0.webp', 'img/ex/press-banca-barra-1.webp']);
});
test('las fotos están en la caché del service worker y en el APK', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8'), www = readFileSync(new URL('tools/build-www.mjs', root), 'utf8');
  assert.match(sw, /exercise-images\.js/);
  assert.match(sw, /ExerciseImages\.files\(\)|img\/ex/);
  assert.match(www, /img', 'ex'|img\/ex|'img'/);
});
test('qué foto le toca a cada ejercicio', () => {
  const has = id => !!I.get(id), idx = M.buildIndex(C.exercises, has);
  assert.equal(M.imageIdFor({ name: 'Lo que sea', catalogId: 'curl-barra' }, idx, has), 'curl-barra');
  assert.equal(M.imageIdFor({ name: 'Press de banca con barra' }, idx, has), 'press-banca-barra');
  assert.equal(M.imageIdFor({ name: 'Bench Press (Barbell)' }, idx, has), 'press-banca-barra');
  assert.equal(M.imageIdFor({ name: 'Mi ejercicio raro' }, idx, has), null);
  assert.equal(M.imageIdFor({ name: 'x', catalogId: 'no-existe' }, idx, has), null);
  assert.equal(M.imageIdFor(null, idx, has), null);
});
