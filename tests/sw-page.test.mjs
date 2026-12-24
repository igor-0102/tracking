// Lo que guarda el service worker al instalarse (sw.js, v3.16.0): un solo archivo con todos los scripts, la página que lo
// pide y lo pesado comprimido. Se ejecuta entero, con unas cachés y una red de mentira que lee los archivos del repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BASE = 'https://ejemplo.test/tracking/', html = read('index.html');
const names = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

function worker() {
  const stores = new Map(), asked = [], url = r => new URL(typeof r === 'string' ? r : r.url, BASE).href, bare = u => u.split('?')[0];
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    const find = (r, o = {}) => m.get(url(r)) || (o.ignoreSearch ? m.get(bare(url(r))) : undefined);
    return { put: async (r, res) => { m.set(url(r), new Response(await res.arrayBuffer(), { headers: res.headers })); }, match: async (r, o) => find(r, o)?.clone(),
      keys: async () => [...m.keys()].map(u => ({ url: u })), delete: async r => m.delete(url(r)) };
  };
  const caches = { open, match: async (r, o) => (await open(o.cacheName)).match(r) };
  const fetch = async r => { asked.push({ url: r.url, cache: r.cache }); return new Response(readFileSync(new URL(`../${r.url.slice(BASE.length)}`, import.meta.url))); };
  class LocalRequest extends Request { constructor(u, o) { super(new URL(u, BASE), o); } }
  const self = { addEventListener() {}, clients: {}, CompressionStream };
  const context = vm.createContext({ self, importScripts() {}, caches, fetch, location: new URL('sw.js', BASE), URL, Response, Request: LocalRequest, CompressionStream, DecompressionStream, console });
  vm.runInContext(`${read('sw.js')}\n;globalThis.api = { saveApp, openPage, openFile, joinScripts, cutScript, pageWithJoined, trimTiles, version: VERSION, tileMax: TILE_MAX };`, context);
  return { ...context.api, stores, asked, open };
}
const sw = worker(), get = path => ({ url: BASE + path });
await sw.saveApp();
const saved = sw.stores.get(sw.version), size = f => saved.get(BASE + f).clone().arrayBuffer().then(b => b.byteLength);
const text = f => saved.get(BASE + f).clone().text();

test('los scripts se guardan una sola vez, juntos, y la página pide solo ese archivo', async () => {
  assert.deepEqual([...saved.keys()].filter(u => names.includes(u.slice(BASE.length))), []);
  const page = await text('index-junto.html');
  assert.deepEqual([...page.matchAll(/<script[^>]* src="([^"]+)"/g)].map(m => m[1]), ['app-junto.js']);
  assert.match(page, /<script defer src="app-junto\.js"><\/script>/);
  assert.equal(await (await sw.openPage(get(''))).text(), page);
});

test('el archivo junto es válido entero: ningún nombre repetido entre dos scripts', async () => {
  const joined = await text('app-junto.js');
  new vm.Script(joined, { filename: 'app-junto.js' });
  assert.ok(joined.startsWith("'use strict';") && joined.trimEnd().endsWith('window.APP_JUNTA = true;'));
});

test('cada script suelto sale entero del archivo junto', async () => {
  for (const name of names) assert.equal(await (await sw.openFile(get(name))).text(), read(name), name);
});

test('si el archivo junto falla, se abre la página de siempre con los scripts sueltos', async () => {
  assert.equal(await (await sw.openPage(get('?sueltos'))).text(), html);
  assert.match(await text('index-junto.html'), /APP_JUNTA[\s\S]*sueltos/);
});

test('lo pesado se guarda comprimido y se recupera igual', async () => {
  for (const name of ['foods-usda.js', 'vendor/leaflet/leaflet.js']) {
    assert.ok(await size(name) < read(name).length * 0.4, name);
    assert.equal(await (await sw.openFile(get(name))).text(), read(name), name);
  }
});

test('se baja todo sin pasar por la otra caché del navegador, y cada archivo una vez', () => {
  assert.ok(sw.asked.length > names.length && sw.asked.every(a => a.cache === 'no-store'));
  assert.equal(new Set(sw.asked.map(a => a.url)).size, sw.asked.length);
});

test('un script desconocido o un texto raro no rompen nada', () => {
  assert.equal(sw.cutScript(sw.joinScripts(['a.js', 'b.js'], ['1', '2 // fin']), 'c.js'), null);
  assert.equal(sw.cutScript(sw.joinScripts(['a.js', 'b.js'], ['1', '2 // fin']), 'a.js'), '1');
  assert.equal(sw.cutScript(sw.joinScripts(['a.js', 'b.js'], ['1', '2 // fin']), 'b.js'), '2 // fin');
  assert.equal(sw.pageWithJoined('<p>$& $1</p>'), '<p>$& $1</p>');
});

test('mapa: al pasarse del máximo se quitan las teselas más antiguas, sin contarlas cada vez', async () => {
  const c = await sw.open('trk-tiles');
  for (let i = 0; i < sw.tileMax; i++) await c.put(`t/${i}.png`, new Response('x'));
  await sw.trimTiles(c);
  assert.equal((await c.keys()).length, sw.tileMax);
  await c.put('t/nueva.png', new Response('x'));
  await sw.trimTiles(c);
  const left = (await c.keys()).map(k => k.url.split('/').pop());
  assert.equal(left.length, sw.tileMax - 100);
  assert.ok(left.includes('nueva.png') && !left.includes('0.png'));
});
