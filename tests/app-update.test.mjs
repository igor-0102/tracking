// Tests de los mensajes de búsqueda de actualizaciones. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { statusMessage } = createRequire(import.meta.url)('../app-update.js');

test('muestra el estado de búsqueda', () => {
  assert.equal(statusMessage('checking', '3.1.0'), 'Buscando…');
});
test('avisa cuando hay una versión nueva', () => {
  assert.equal(statusMessage('available', '3.1.0'), 'Hay una versión nueva');
});
test('muestra la versión actual cuando no hay cambios', () => {
  assert.equal(statusMessage('current', '3.1.0'), 'Ya tienes la última versión (3.1.0)');
});
test('explica que no se puede buscar sin conexión', () => {
  assert.equal(statusMessage('offline', '3.1.0'), 'Sin conexión, prueba más tarde');
});
test('da un mensaje legible ante un error del service worker', () => {
  assert.equal(statusMessage('error', '3.1.0'), 'No se pudo buscar, prueba más tarde');
});
