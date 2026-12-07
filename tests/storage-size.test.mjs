// Tests de C81 (storage-size.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const S = createRequire(import.meta.url)('../storage-size.js');

test('fmt: B, KB, MB y GB en español', () => {
  assert.equal(S.fmt(0), '0 B');
  assert.equal(S.fmt(1536), '1,5 KB');
  assert.equal(S.fmt(14 * 1024 * 1024), '14 MB');
  assert.equal(S.fmt(3.25 * 1024 ** 3), '3,3 GB');
  assert.equal(S.fmt(null), '0 B');
});

test('line y photosBytes', () => {
  assert.equal(S.line(14 * 1024 * 1024, 11 * 1024 * 1024), 'Espacio usado: 14 MB (fotos 11 MB)');
  assert.equal(S.line(2048, 0), 'Espacio usado: 2 KB');
  assert.equal(S.line(undefined, 0), '');
  assert.equal(S.photosBytes([{ blob: { size: 100 }, thumb: { size: 20 } }, { blob: null }, null]), 120);
});
