// Coherencia de la lista de archivos: index.html, sw.js (sin conexión) y tools/build-www.mjs (APK).
// Si añades un archivo web y te olvidas de una de las tres listas, la app falla sin conexión o en el APK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html'), sw = read('sw.js'), www = read('tools/build-www.mjs');
const pageFiles = [...html.matchAll(/<script src="([^"]+)"/g), ...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
const swAssets = [...sw.slice(0, sw.indexOf('];')).matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
const wwwFiles = [...www.slice(www.indexOf('const files'), www.indexOf('];', www.indexOf('const files'))).matchAll(/'([^']+)'/g)].map(m => m[1]);
const dups = list => list.filter((f, i) => list.indexOf(f) !== i);

test('cada script y estilo de index.html se guarda para usar sin conexión y va en el APK', () => {
  assert.deepEqual(pageFiles.filter(f => !swAssets.includes(f)), [], 'faltan en ASSETS de sw.js');
  assert.deepEqual(pageFiles.filter(f => !wwwFiles.includes(f)), [], 'faltan en files de tools/build-www.mjs');
});

test('sin archivos repetidos ni que no existan', () => {
  assert.deepEqual(dups(pageFiles), []);
  assert.deepEqual(dups(swAssets), []);
  assert.deepEqual(dups(wwwFiles), []);
  const missing = [...new Set([...pageFiles, ...swAssets, ...wwwFiles])].filter(f => !existsSync(new URL(`../${f}`, import.meta.url)));
  assert.deepEqual(missing, []);
});

test('todo .js de la raíz se usa (en la página o cargado aparte)', () => {
  const lazy = ['sw.js', 'foods-usda.js'];                     // service worker y base USDA (se carga al pedirla)
  const js = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.deepEqual(js.filter(f => !pageFiles.includes(f) && !lazy.includes(f)), []);
});
