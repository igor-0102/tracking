/* Tracking · service worker: guarda la app para usarla sin conexión.
   Al publicar cambios, sube VERSION para que los móviles se actualicen. */
const VERSION = 'tracking-3.16.0';
const ASSETS = [
  './index.html',
  './styles.css',
  './styles-extra.css',
  './exercise-images.js',
  './weight-chart.js',
  './exercise-bank.js',
  './exercise-bank-match.js',
  './exercise-bank-picker.js',
  './exercise-bank-filter.js',
  './exercise-muscle-guess.js',
  './text.js',
  './dates.js',
  './num.js',
  './steps.js',
  './home.js',
  './steps-page.js',
  './steps-calendar.js',
  './steps-calendar-ui.js',
  './steps-xlsx.js',
  './steps-hours.js',
  './steps-day-ui.js',
  './steps-compare.js',
  './steps-goal.js',
  './steps-badges.js',
  './steps-weight.js',
  './week-summary.js',
  './steps-insights-ui.js',
  './steps-badges-ui.js',
  './week-summary-ui.js',
  './weigh-nudge.js',
  './gym-workout.js',
  './gym-hevy.js',
  './workout-csv.js',
  './gym-exercise-page.js',
  './apk-notice.js',
  './apk-update-ui.js',
  './apk-version.js',
  './health-ui.js',
  './health-runs-ui.js',
  './shared-file.js',
  './health-write.js',
  './health-write-ui.js',
  './links-ui.js',
  './links-guide.js',
  './hevy-api.js',
  './hevy-link-ui.js',
  './hevy-text.js',
  './hevy-text-ui.js',
  './health-import.js',
  './health-runs.js',
  './health-note.js',
  './run-native-gps.js',
  './photo-folder.js',
  './vendor/leaflet/leaflet.js',
  './vendor/leaflet/leaflet.css',
  './run-routes-ui.js',
  './route-plan.js',
  './map-view.js',
  './exercise-thumbs.js',
  './exercise-image-match.js',
  './run-shoes-ui.js',
  './shoes.js',
  './run-insights.js',
  './run-compare.js',
  './run-predict.js',
  './run-intervals-ui.js',
  './intervals.js',
  './routine-templates-ui.js',
  './routine-templates.js',
  './exercise-insights.js',
  './plateau.js',
  './exercise-records.js',
  './warmup-ui.js',
  './warmup.js',
  './gym-motivation.js',
  './workout-view.js',
  './workout-view-ui.js',
  './track-pack.js',
  './tracks-store.js',
  './app-update.js',
  './changelog.js',
  './changelog-ui.js',
  './csv.js',
  './weight-trend.js',
  './water.js',
  './water-ui.js',
  './shop-marks.js',
  './diet-shopping.js',
  './diet-week.js',
  './diet-week-ui.js',
  './diet-export.js',
  './routine-duration.js',
  './muscle-week.js',
  './deload.js',
  './deload-ui.js',
  './gym-month.js',
  './gym-month-ui.js',
  './body-fat.js',
  './body-fat-ui.js',
  './weight-badges.js',
  './weight-cards-ui.js',
  './backup-nudge.js',
  './backup-nudge-ui.js',
  './storage-size.js',
  './storage-ui.js',
  './backup-summary.js',
  './paint.js',
  './app.js',
  './file-export.js',
  './backup.js',
  './weight-history.js',
  './settings-blocks.js',
  './info-hints-data.js',
  './info-hints.js',
  './weight-xlsx.js',
  './weight-extras.js',
  './ranges.js',
  './chart-ranges.js',
  './gym.js',
  './gym-rest-state.js',
  './gym-active-backup.js',
  './gym-portability.js',
  './gym-history-search.js',
  './gym-dashboard-analysis.js',
  './gym-summary-comparison.js',
  './routine-history.js',
  './gym-routine-page.js',
  './body-map.js',
  './muscle-pop.js',
  './exercise-guide.js',
  './exercise-tabs.js',
  './exercise-catalog.js',
  './exercise-regions.js',
  './exercise-picker-search.js',
  './exercise-picker-filters.js',
  './gym-exercise-enhancements.js',
  './gym-exercise-picker.js',
  './gym-muscle-search.js',
  './run-ui.js',
  './run-parts.js',
  './run-charts.js',
  './run-map-ui.js',
  './run-activity.js',
  './run-record.js',
  './gymcalc.js',
  './gym-plus.js',
  './gym-calendar-calc.js',
  './workout-muscle.js',
  './gym-calendar.js',
  './gym-units.js',
  './geo.js',
  './gpx.js',
  './run-series.js',
  './run-stats.js',
  './body.js',
  './photos-store.js',
  './photos.js',
  './photos-ui.js',
  './photos-calendar.js',
  './photos-compare.js',
  './photos-zip.js',
  './photos-backup.js',
  './native.js',
  './nutri.js',
  './foods.js',
  './prepared-foods.js',
  './foods-db.js',
  './foods-usda.js',
  './diet.js',
  './diet-option-editor.js',
  './diet-foods.js',
  './diet-adjustment.js',
  './diet-adjustment-ui.js',
  './activity-ui.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

// Fotos de ejercicios (exercise-images.js): caché aparte que no se borra al actualizar la app,
// así solo se descargan las que falten. Si cambian las fotos, sube IMG_CACHE.
const IMG_CACHE = 'trk-ex-img-1';
// v3.16.0: las dos listas de fotos solo se cargan al instalar y al activar, no cada vez que se abre la app.
const loadPhotoLists = () => { if (!self.ExerciseBank) importScripts('./exercise-images.js', './exercise-bank.js'); };
// Sin pasar por la otra caché del navegador: antes quedaba todo guardado dos veces (unos 12 MB de más).
const direct = url => new Request(url, { cache: 'no-store' });
async function cacheFiles(files) {
  const c = await caches.open(IMG_CACHE), have = new Set((await c.keys()).map(r => r.url));
  const missing = files.filter(f => !have.has(new URL(f, location.href).href)).map(direct);
  // De 40 en 40: si el móvil corta a medias, lo ya bajado se queda y la próxima vez sigue por donde iba.
  for (let i = 0; i < missing.length; i += 40) await c.addAll(missing.slice(i, i + 40));
}
const cacheExerciseImages = () => cacheFiles(self.ExerciseImages.files());
// Banco de fotos (img/bank/, ~6 MB): se baja después de instalar, sin retrasar la actualización.
async function cacheBankImages() {
  try { loadPhotoLists(); await cacheFiles(self.ExerciseBank.files()); }
  catch (error) { console.warn('Banco de fotos:', error); }
}

/* v3.16.0 · Un solo archivo con todos los scripts de index.html (app-junto.js): abre antes que ~170 y se guarda una vez.
   - Si hace falta un script suelto, se corta de ahí (cutScript).
   - Si el archivo junto fallase al abrir, la página se vuelve a cargar con los scripts sueltos (?sueltos): un fallo en uno
     no deja la app sin abrir. */
const PAGE = './index-junto.html', JOINED = './app-junto.js', TAG = /<script src="([^"]+)"><\/script>\s*/g;
const mark = name => `\n;/*@@ ${name} @@*/\n`;
const scriptNames = html => [...html.matchAll(TAG)].map(m => m[1]);
const joinScripts = (names, codes) => `'use strict';${names.map((name, i) => mark(name) + codes[i]).join('')}\n;/*@@ fin @@*/\nwindow.APP_JUNTA = true;\n`;
function cutScript(joined, name) {
  const start = joined.indexOf(mark(name)) + mark(name).length;
  return start < mark(name).length ? null : joined.slice(start, joined.indexOf('\n;/*@@ ', start));
}
const FALLBACK = `<script>addEventListener('error', function (e) {
  if (window.APP_JUNTA || (e.target !== window && !/app-junto/.test(e.target.src))) return;
  location.replace(location.pathname + (location.search ? location.search + '&' : '?') + 'sueltos');
}, true);</script>`;
function pageWithJoined(html) {
  let first = true;
  return html.replace(TAG, () => { const out = first ? `${FALLBACK}\n<script defer src="${JOINED.slice(2)}"></script>\n` : ''; first = false; return out; });
}

// Lo que pesa y se usa poco (alimentos del USDA y mapas) se guarda comprimido y se descomprime al pedirlo.
const PACKED = ['./foods-usda.js', './vendor/leaflet/leaflet.js'];
const typed = (body, type, extra) => new Response(body, { headers: { 'content-type': `${type}; charset=utf-8`, ...extra } });
const pack = res => (self.CompressionStream ? typed(res.body.pipeThrough(new CompressionStream('gzip')), 'text/javascript', { 'x-comprimido': 'gzip' }) : res);
const unpack = res => (res.headers.get('x-comprimido') ? typed(res.body.pipeThrough(new DecompressionStream('gzip')), 'text/javascript') : res);

async function download(url) {
  const res = await fetch(direct(url));
  if (!res.ok) throw new Error(`No se pudo bajar ${url} (${res.status})`);
  return res;
}
async function saveApp() {
  const html = await (await download('./index.html')).text(), names = scriptNames(html);
  const rest = ASSETS.filter(url => url !== './index.html' && !names.includes(url.slice(2)));
  const [codes, files] = await Promise.all([Promise.all(names.map(async n => (await download(`./${n}`)).text())), Promise.all(rest.map(download))]);
  const c = await caches.open(VERSION);
  await Promise.all([
    c.put('./index.html', typed(html, 'text/html')), c.put(PAGE, typed(pageWithJoined(html), 'text/html')),
    c.put(JOINED, typed(joinScripts(names, codes), 'text/javascript')),
    ...files.map((res, i) => c.put(rest[i], PACKED.includes(rest[i]) ? pack(res) : res)),
  ]);
}

self.addEventListener('install', e => {
  loadPhotoLists();
  e.waitUntil(Promise.all([saveApp(), cacheExerciseImages()]));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => (k.startsWith('tracking-') && k !== VERSION) || (k.startsWith('trk-ex-img-') && k !== IMG_CACHE)).map(k => caches.delete(k)));
    await self.clients.claim();
    cacheBankImages();
    if (keys.includes(TILE_CACHE)) await trimTiles(await caches.open(TILE_CACHE));
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

// Teselas del mapa de OpenStreetMap (D1): las ya vistas se guardan para verlas otra vez sin conexión.
// Solo las que el usuario mira (nada de descargas masivas, como pide su política de uso); máximo 800 (v3.16.0; antes 2000,
// que podían ocupar 40 MB). Al pasarse se quitan las más antiguas de 100 en 100, para no contarlas con cada una.
const TILE_CACHE = 'trk-tiles', TILE_MAX = 800;
let tileCount = null;
async function trimTiles(c) {
  if (tileCount != null && ++tileCount <= TILE_MAX) return;
  const keys = await c.keys(), extra = keys.length > TILE_MAX ? keys.length - TILE_MAX + 100 : 0;
  tileCount = keys.length - extra;
  await Promise.all(keys.slice(0, extra).map(k => c.delete(k)));
}
async function tile(req) {
  const c = await caches.open(TILE_CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) { await c.put(req, res.clone()); await trimTiles(c); }
  return res;
}

// v3.8.1: la caché de la app se abre una sola vez (antes, una vez por cada uno de los ~130 archivos al abrir).
let appCacheP = null;
const appCache = () => (appCacheP ||= caches.open(VERSION));

async function openPage(req) {
  const cache = await appCache(), loose = new URL(req.url).searchParams.has('sueltos');
  return (!loose && await cache.match(PAGE)) || (await cache.match('./index.html')) || fetch(req);
}
async function looseScript(cache, req) {
  const name = new URL(req.url).pathname.slice(new URL('./', location.href).pathname.length), joined = name.endsWith('.js') && await cache.match(JOINED);
  const code = joined && cutScript(await joined.text(), name);
  return code ? typed(code, 'text/javascript') : null;
}
async function openFile(req) {
  const cache = await appCache();
  const hit = (await cache.match(req, { ignoreSearch: true })) || (await caches.match(req, { cacheName: IMG_CACHE })) || (await looseScript(cache, req));
  if (hit) return unpack(hit);
  const res = await fetch(req);
  if (res.ok && new URL(req.url).pathname.includes('/img/bank/')) (await caches.open(IMG_CACHE)).put(req, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname === 'tile.openstreetmap.org') e.respondWith(tile(req));
  else if (url.origin === location.origin) e.respondWith(req.mode === 'navigate' ? openPage(req) : openFile(req));
});
