/* Tracking · service worker: guarda la app para usarla sin conexión.
   Al publicar cambios, sube VERSION para que los móviles se actualicen. */
const VERSION = 'tracking-3.15.0';
const ASSETS = [
  './',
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
importScripts('./exercise-images.js', './exercise-bank.js');
async function cacheFiles(files) {
  const c = await caches.open(IMG_CACHE);
  const missing = [];
  for (const f of files) if (!(await c.match('./' + f))) missing.push('./' + f);
  // De 40 en 40: si el móvil corta a medias, lo ya bajado se queda y la próxima vez sigue por donde iba.
  for (let i = 0; i < missing.length; i += 40) await c.addAll(missing.slice(i, i + 40));
}
const cacheExerciseImages = () => cacheFiles(self.ExerciseImages.files());
// Banco de fotos (img/bank/, ~6 MB): se baja después de instalar, sin retrasar la actualización.
const cacheBankImages = () => cacheFiles(self.ExerciseBank.files()).catch(error => console.warn('Banco de fotos:', error));

// v3.14.0: para abrir antes, se guarda una copia de la página con todos los scripts ya dentro: una lectura en vez de ~170
// (medido con el procesador frenado 4 veces: de 417 a 229 ms hasta que la app está lista). Cada archivo sigue en su propio <script>, así que si uno falla no
// arrastra a los demás. Si no se puede preparar, se usa index.html con los archivos sueltos, como siempre.
const PAGE = './index-junto.html';
async function joinScripts(html, read) {
  const parts = await Promise.all(html.split(/(<script src="[^"]+"><\/script>)/).map(async part => {
    const m = /^<script src="([^"]+)">/.exec(part), code = m && await read(`./${m[1]}`);
    return code ? `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>` : part;
  }));
  return parts.join('');
}
async function savePage(c) {
  const read = async url => { const r = await c.match(url); return r ? r.text() : ''; };
  try { await c.put(PAGE, new Response(await joinScripts(await read('./index.html'), read), { headers: { 'content-type': 'text/html; charset=utf-8' } })); }
  catch (error) { console.warn('Página con los scripts dentro:', error); }
}

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(VERSION).then(async c => { await c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))); await savePage(c); }),
    cacheExerciseImages(),
  ]));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => (k.startsWith('tracking-') && k !== VERSION) || (k.startsWith('trk-ex-img-') && k !== IMG_CACHE)).map(k => caches.delete(k)));
    await self.clients.claim();
    cacheBankImages();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

// Teselas del mapa de OpenStreetMap (D1): las ya vistas se guardan para verlas otra vez sin conexión.
// Solo las que el usuario mira (nada de descargas masivas, como pide su política de uso); máximo 2000.
const TILE_CACHE = 'trk-tiles', TILE_MAX = 2000;
async function tile(req) {
  const c = await caches.open(TILE_CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await c.put(req, res.clone());
    const keys = await c.keys();
    if (keys.length > TILE_MAX) await Promise.all(keys.slice(0, keys.length - TILE_MAX).map(k => c.delete(k)));
  }
  return res;
}

// v3.8.1: la caché de la app se abre una sola vez (antes, una vez por cada uno de los ~130 archivos al abrir).
let appCacheP = null;
const appCache = () => (appCacheP ||= caches.open(VERSION));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'GET' && new URL(req.url).hostname === 'tile.openstreetmap.org') { e.respondWith(tile(req)); return; }
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await appCache();
    if (req.mode === 'navigate') {
      return (await cache.match(PAGE)) || (await cache.match('./index.html')) || fetch(req);
    }
    const hit = (await cache.match(req, { ignoreSearch: true })) || (await caches.match(req, { cacheName: IMG_CACHE }));
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && new URL(req.url).pathname.includes('/img/bank/')) (await caches.open(IMG_CACHE)).put(req, res.clone());
    return res;
  })());
});
