// Lo que guarda el service worker al instalarse (sw.js, v3.16.0): un solo archivo con todos los scripts, la página que lo
// pide, lo pesado comprimido y las fotos de ejercicios en paquetes. Se ejecuta entero, con unas cachés y una red de mentira que lee los archivos del repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BASE = 'https://ejemplo.test/tracking/', html = read('index.html');
const names = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

const require = createRequire(import.meta.url), ExerciseImages = require('../exercise-images.js'), ExerciseBank = require('../exercise-bank.js');

function worker() {
  const stores = new Map(), asked = [], net = { left: Infinity }, url = r => new URL(typeof r === 'string' ? r : r.url, BASE).href, bare = u => u.split('?')[0];
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    const find = (r, o = {}) => m.get(url(r)) || (o.ignoreSearch ? m.get(bare(url(r))) : undefined);
    return { put: async (r, res) => { m.set(url(r), new Response(await res.arrayBuffer(), { headers: res.headers })); }, match: async (r, o) => find(r, o)?.clone(),
      keys: async () => [...m.keys()].map(u => ({ url: u })), delete: async r => m.delete(url(r)) };
  };
  const caches = { open, match: async (r, o) => (stores.has(o.cacheName) ? (await open(o.cacheName)).match(r) : undefined), has: async n => stores.has(n), delete: async n => stores.delete(n) };
  const fetch = async r => { if (net.left-- <= 0) throw new TypeError('sin internet'); asked.push({ url: r.url, cache: r.cache }); return new Response(readFileSync(new URL(`../${r.url.slice(BASE.length)}`, import.meta.url))); };
  class LocalRequest extends Request { constructor(u, o) { super(new URL(u, BASE), o); } }
  const self = { addEventListener() {}, clients: {}, CompressionStream };
  const context = vm.createContext({ self, importScripts() { Object.assign(self, { ExerciseImages, ExerciseBank }); }, Blob, caches, fetch, location: new URL('sw.js', BASE), URL, Response, Request: LocalRequest, CompressionStream, DecompressionStream, console });
  vm.runInContext(`${read('sw.js')}\n;globalThis.api = { saveApp, openPage, openFile, joinScripts, cutScript, pageWithJoined, trimTiles, savePhotos, photosName: IMG_CACHE, looseName: IMG_LOOSE, perPack: PACK, version: VERSION, tileMax: TILE_MAX };`, context);
  return { ...context.api, stores, asked, open, net };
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

/* ---------- Fotos de ejercicios ---------- */
const photos = [...ExerciseImages.files(), ...ExerciseBank.files()], bytes = f => readFileSync(new URL(`../${f}`, import.meta.url));
const opened = async (w, f) => Buffer.from(await (await w.openFile(get(f))).arrayBuffer());
const allSame = async w => { for (const f of photos) assert.ok(bytes(f).equals(await opened(w, f)), f); };
const quiet = async fn => { const warn = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = warn; } };

test('las fotos se guardan en paquetes y salen iguales, sin volver a pedirlas', async () => {
  const w = worker();
  await w.savePhotos();
  const saved = w.stores.get(w.photosName), total = photos.reduce((sum, f) => sum + bytes(f).length, 0);
  assert.equal(saved.size, Math.ceil(photos.length / w.perPack) + 2);           // los paquetes, el índice y la marca de «completas»
  assert.equal(w.asked.length, photos.length);
  await allSame(w);
  await w.savePhotos();
  assert.equal(w.asked.length, photos.length);
  const kept = (await Promise.all([...saved.values()].map(r => r.clone().arrayBuffer()))).reduce((sum, b) => sum + b.byteLength, 0);
  assert.ok(kept < total * 1.01, `${kept} bytes para ${total}`);
});

test('las fotos sueltas de antes pasan a los paquetes sin bajarlas otra vez, y se borran', async () => {
  const w = worker(), loose = await w.open(w.looseName);
  for (const f of photos.slice(100, 900)) await loose.put(f, new Response(bytes(f)));
  assert.ok(bytes(photos[100]).equals(await opened(w, photos[100])));            // antes de pasarlas se ven igual
  assert.equal(w.asked.length, 0);
  await w.savePhotos();
  assert.equal(w.asked.length, photos.length - 800);
  assert.ok(!w.stores.has(w.looseName));
  await allSame(w);
});

test('si se corta a medias, la próxima vez sigue por donde iba', async () => {
  const w = worker();
  w.net.left = 95;                                                               // dos paquetes enteros y 15 fotos del tercero
  await quiet(() => w.savePhotos());
  assert.ok(bytes(photos[90]).equals(await opened(w, photos[90])));
  assert.equal(await (await w.open(w.photosName)).match('./fotos/completas'), undefined);
  await assert.rejects(opened(w, photos[300]), /sin internet/);
  w.net.left = Infinity;
  await w.savePhotos();
  assert.equal(new Set(w.asked.map(a => a.url)).size, photos.length);
  assert.equal(w.asked.length, photos.length);
  await allSame(w);
});

test('si el índice de las fotos se estropea, se piden por internet', async () => {
  const w = worker();
  await w.savePhotos();
  const again = worker();
  again.stores.set(w.photosName, new Map(w.stores.get(w.photosName)));
  await (await again.open(w.photosName)).put('./fotos/indice', new Response('{roto'));
  assert.ok(bytes(photos[5]).equals(await quiet(() => opened(again, photos[5]))));
  assert.equal(again.asked.length, 1);
});
