// Tests de C10e/f (workout-view.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const V = createRequire(import.meta.url)('../workout-view.js');

test('por defecto todo se ve (ajustes antiguos sin las claves)', () => {
  assert.deepEqual(V.prefs({}), { previous: true, suggestions: true, notes: true });
  assert.deepEqual(V.prefs(undefined), { previous: true, suggestions: true, notes: true });
  assert.deepEqual(V.pageClasses({}), []);
});

test('apagar cada opción añade su clase', () => {
  const s = { [V.KEYS.previous]: false, [V.KEYS.suggestions]: false, [V.KEYS.notes]: false };
  assert.deepEqual(V.prefs(s), { previous: false, suggestions: false, notes: false });
  assert.deepEqual(V.pageClasses(s), ['wk-no-prev', 'wk-no-sug', 'wk-no-notes']);
  assert.deepEqual(V.pageClasses({ [V.KEYS.suggestions]: false }), ['wk-no-sug']);
});

test('ocultar una nota no borra su texto y se puede volver a ver', () => {
  const ex = { notes: 'Agarre estrecho' };
  assert.equal(V.noteVisible(ex), true);
  assert.equal(V.noteMenuLabel(ex), 'Ocultar nota');
  assert.equal(V.toggleNote(ex), false);
  assert.equal(ex.notes, 'Agarre estrecho');
  assert.equal(V.noteVisible(ex), false);
  assert.equal(V.noteMenuLabel(ex), 'Ver nota');
  assert.equal(V.toggleNote(ex), true);
  assert.equal(V.noteVisible(ex), true);
});

test('sin texto: «Añadir nota» la muestra vacía; los datos antiguos con showNotes siguen igual', () => {
  const ex = {};
  assert.equal(V.noteVisible(ex), false);
  assert.equal(V.noteMenuLabel(ex), 'Añadir nota');
  V.toggleNote(ex);
  assert.equal(V.noteVisible(ex), true);
  assert.equal(V.noteVisible({ showNotes: true, notes: '' }), true);
  assert.equal(V.noteVisible({ notes: '   ' }), false);
  assert.equal(V.noteVisible(null), false);
});
