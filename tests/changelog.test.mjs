// Tests de la lista de novedades. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../changelog.js');
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('la última versión de las novedades es la de package.json, app.js y sw.js', () => {
  const v = JSON.parse(read('package.json')).version;
  assert.equal(C.latest().version, v, 'añade la versión nueva arriba en changelog.js');
  assert.match(read('app.js'), new RegExp(`APP_VERSION = '${v.replace(/\./g, '\\.')}'`));
  assert.match(read('sw.js'), new RegExp(`tracking-${v.replace(/\./g, '\\.')}'`));
});
test('las versiones van de la más nueva a la más antigua, sin repetir y con algo dentro', () => {
  C.VERSIONS.forEach((v, i) => {
    assert.ok(v.items.length > 0, `${v.version} sin novedades`);
    assert.match(v.date, /^\d{4}-\d{2}-\d{2}$/);
    if (i) assert.ok(C.compare(C.VERSIONS[i - 1].version, v.version) > 0, `${v.version} fuera de orden`);
  });
});
test('docs/NOVEDADES.md está al día (npm run build:novedades)', () => {
  assert.equal(read('docs/NOVEDADES.md'), C.toMarkdown());
});
test('compara versiones por números, no como texto', () => {
  assert.ok(C.compare('3.10.0', '3.9.0') > 0);
  assert.equal(C.compare('3.2.1', '3.2.1'), 0);
});
test('enseña solo lo nuevo desde la última versión vista', () => {
  assert.deepEqual(C.unseen('3.1.0', '3.2.1').map(v => v.version), ['3.2.1', '3.2.0']);
  assert.deepEqual(C.unseen('3.2.1', '3.2.1'), []);
  assert.deepEqual(C.unseen(null, '3.2.1'), []);
});
