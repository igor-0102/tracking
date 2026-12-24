// Coherencia de la lista de archivos: index.html y sw.js. Si añades un archivo web y te olvidas de una de las dos, la app falla
// sin conexión. El APK no lleva la web dentro (v3.16.0): la app la baja de GitHub Pages y sw.js la guarda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html'), sw = read('sw.js');
const pageFiles = [...html.matchAll(/<script src="([^"]+)"/g), ...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
const swAssets = [...sw.slice(0, sw.indexOf('];')).matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
const dups = list => list.filter((f, i) => list.indexOf(f) !== i);

test('cada script y estilo de index.html se guarda para usar sin conexión', () => {
  assert.deepEqual(pageFiles.filter(f => !swAssets.includes(f)), [], 'faltan en ASSETS de sw.js');
});

test('sin archivos repetidos ni que no existan', () => {
  assert.deepEqual(dups(pageFiles), []);
  assert.deepEqual(dups(swAssets), []);
  const missing = [...new Set([...pageFiles, ...swAssets])].filter(f => !existsSync(new URL(`../${f}`, import.meta.url)));
  assert.deepEqual(missing, []);
});

test('todo .js de la raíz se usa (en la página o cargado aparte)', () => {
  const lazy = ['sw.js', 'foods-usda.js'];                     // service worker y base USDA (se carga al pedirla)
  const js = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.js'));
  assert.deepEqual(js.filter(f => !pageFiles.includes(f) && !lazy.includes(f)), []);
});

test('el APK abre la web de GitHub Pages y lleva dentro solo el aviso de «Sin conexión»', () => {
  const { server, webDir } = JSON.parse(read('capacitor.config.json')), build = read('tools/build-www.mjs');
  assert.match(server.url, /^https:\/\/igor-0102\.github\.io\/tracking\/$/);
  assert.ok(webDir === 'www' && build.includes(`'${server.errorPath}'`) && existsSync(new URL('../native/offline.html', import.meta.url)));
});
