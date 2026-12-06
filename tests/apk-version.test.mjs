// Tests del aviso de APK nuevo (apk-version.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const A = createRequire(import.meta.url)('../apk-version.js');

test('compare ordena versiones por números, no por texto', () => {
  assert.equal(A.compare('3.10.0', '3.5.0'), 1);
  assert.equal(A.compare('2.5.2', '3.5.0'), -1);
  assert.equal(A.compare('3.5', '3.5.0'), 0);
});

test('needsUpdate: solo si el APK es más viejo y no cerraste el aviso', () => {
  assert.equal(A.needsUpdate('3.4.0', null, '3.5.0'), true);
  assert.equal(A.needsUpdate('3.5.0', null, '3.5.0'), false);
  assert.equal(A.needsUpdate('3.4.0', '3.5.0', '3.5.0'), false);
  assert.equal(A.needsUpdate('3.4.0', '3.4.0', '3.5.0'), true);
  assert.equal(A.needsUpdate(null, null, '3.5.0'), false);
});
